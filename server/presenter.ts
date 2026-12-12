import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Express, Request, Response } from 'express'
import { ownerKey } from './room'

const eightHours = 8 * 60 * 60_000
const token = () => randomBytes(24).toString('base64url')
const publicError = 'Scan the current QR on the projector to join.'

// The QR is a short-lived admission pass, never a presenter session.
// A recently rotated pass has a brief overlap for phones opening their browser.
export class Tickets {
  private current = ''
  private old = ''
  private issued = 0
  private grants = new Map<string, number>()
  show(now = Date.now()) {
    this.current = token()
    this.old = ''
    this.issued = now
  }
  hide() {
    this.current = ''
    this.old = ''
  }
  expire(now = Date.now()) {
    for (const [key, until] of this.grants) if (now >= until) this.grants.delete(key)
    if (this.current && now - this.issued >= 120_000) {
      this.old = now - this.issued < 135_000 ? this.current : ''
      this.issued += Math.floor((now - this.issued) / 120_000) * 120_000
      this.current = token()
    }
    if (now - this.issued >= 15_000) this.old = ''
  }
  url(origin: string, now = Date.now()) {
    this.expire(now)
    return this.current ? origin + '/join#' + this.current : ''
  }
  accept(key: string, pass: unknown, now = Date.now()) {
    this.expire(now)
    if (this.grants.has(key)) return true
    if (
      !this.current ||
      !pass ||
      !(pass === this.current || pass === this.old) ||
      this.grants.size >= 250
    )
      return false
    this.grants.set(key, now + 15 * 60_000)
    return true
  }
  allows(key: string, now = Date.now()) {
    return (this.grants.get(key) ?? 0) > now
  }
  resume(key: string, now = Date.now()) {
    this.grants.set(key, now + 15 * 60_000)
  }
  renew(key: string, now = Date.now()) {
    if (this.allows(key, now)) this.grants.set(key, now + 15 * 60_000)
  }
  revoke(key: string) {
    this.grants.delete(key)
  }
  clear() {
    this.hide()
    this.grants.clear()
  }
}

function passwordCheck(path: string) {
  const raw = readFileSync(path, 'utf8').trim()
  if (!/^[a-f0-9]{32}:[a-f0-9]{64}$/.test(raw)) throw Error('Missing presenter password hash.')
  const [salt, hash] = raw.split(':').map((s) => Buffer.from(s, 'hex'))
  return (value: unknown) =>
    new Promise<boolean>((resolve) => {
      if (typeof value !== 'string' || value.length > 256 || value.length < 12)
        return resolve(false)
      scrypt(value, salt, 32, { N: 131072, r: 8, p: 1, maxmem: 180 * 1024 * 1024 }, (err, out) =>
        resolve(!err && timingSafeEqual(out, hash)),
      )
    })
}

export function restrict(
  app: Express,
  origin: string,
  resetRoom: () => void,
  testing = false,
  laterUntil: (key?: string) => number = () => 0,
) {
  const cookie = testing ? '__Host-grokmingle-test' : '__Host-grokmingle'
  const verify = passwordCheck(process.env.DEMO_HASH_FILE || '')
  const tickets = new Tickets()
  const sessions = new Map<string, number>()
  const failures: number[] = []
  let until = laterUntil()
  let admissionsEnd = 0
  let busy = false
  function stop() {
    until = 0
    admissionsEnd = 0
    tickets.clear()
    resetRoom()
  }
  function expire() {
    const now = Date.now()
    if (until && now >= until) {
      // Background networking never extends a projector QR or a presenter login.
      until = Math.max(laterUntil(), admissionsEnd)
      if (now >= until) stop()
      else tickets.hide()
    }
    for (const [id, deadline] of sessions) if (deadline <= now) sessions.delete(id)
    tickets.expire(now)
  }
  function session(req: Request) {
    return (
      req.headers.cookie
        ?.split(';')
        .map((s) => s.trim())
        .find((s) => s.startsWith(cookie + '='))
        ?.slice(cookie.length + 1) ?? ''
    )
  }
  const state = (req: Request) => ({
    host: sessions.has(session(req)),
    running: !!until && sessions.has(session(req)),
  })
  const denied = (res: Response) => res.status(401).json({ error: 'Presenter sign-in required.' })
  const scan = (res: Response) => res.status(403).json({ error: publicError })
  app.use('/api', (req, res, next) => {
    expire()
    if (req.method === 'POST' && req.headers.origin !== origin)
      return res.status(403).json({ error: 'Open the event site.' })
    next()
  })
  app.get('/api/host', (req, res) => res.json(state(req)))
  app.post('/api/host/login', async (req, res) => {
    while (failures.length && failures[0] <= Date.now() - 60_000) failures.shift()
    if (busy || failures.length >= 10)
      return res.status(429).json({ error: 'Try again in one minute.' })
    busy = true
    let ok = false
    try {
      ok = await verify(req.body?.password)
    } finally {
      busy = false
    }
    if (!ok) {
      failures.push(Date.now())
      return res.status(401).json({ error: 'Incorrect demo password.' })
    }
    const id = token()
    sessions.delete(session(req))
    if (sessions.size >= 4) sessions.delete(sessions.keys().next().value!)
    sessions.set(id, Date.now() + eightHours)
    res.cookie(cookie, id, {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      maxAge: eightHours,
    })
    res.json({ host: true, running: !!until })
  })
  app.post('/api/host/:action', (req, res) => {
    if (!sessions.has(session(req))) return denied(res)
    switch (req.params.action) {
      case 'start':
        if (!until) {
          until = admissionsEnd = Date.now() + eightHours
          tickets.show()
        }
        break
      case 'hide':
        tickets.hide()
        break
      case 'show':
        if (until) {
          until = admissionsEnd = Date.now() + eightHours
          tickets.show()
        }
        break
      case 'stop':
        stop()
        break
      case 'lock':
        sessions.delete(session(req))
        res.clearCookie(cookie, { httpOnly: true, secure: true, sameSite: 'strict', path: '/' })
        break
      default:
        return res.status(400).json({ error: 'Unknown action.' })
    }
    res.json(state(req))
  })
  app.post('/api/admit', (req, res) => {
    const key = ownerKey.safeParse(req.get('X-Participant'))
    if (until && key.success && laterUntil(key.data) > Date.now()) tickets.resume(key.data)
    if (!until || !key.success || !tickets.accept(key.data, req.body?.pass)) return scan(res)
    res.json({ ok: true })
  })
  // Restrict the projector by route, not by a client flag or a guest-supplied key.
  app.all(['/api/square', '/api/demo/script', '/api/tts'], (req, res, next) => {
    if (!sessions.has(session(req))) return denied(res)
    if (!until) return res.status(409).json({ error: 'Start the demo first.' })
    next()
  })
  return { tickets, expire, running: () => !!until, scan }
}
