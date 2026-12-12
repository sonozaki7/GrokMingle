import express from 'express'
import compression from 'compression'
import { createServer as httpServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { Party, ownerKey } from './room'
import { restrict } from './presenter'
import { readFileSync } from 'node:fs'

const port = Number(process.env.PORT || 4173)
const dev = process.argv.includes('--dev')
const lan = !dev && process.argv.includes('--lan')
const ipv4 = Object.values(networkInterfaces())
  .flat()
  .find(
    (n) =>
      n &&
      !n.internal &&
      n.family === 'IPv4' &&
      /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address),
  )?.address
const local = 'http://localhost:' + port
const roomOrigin = process.env.PUBLIC_ORIGIN
  ? new URL(process.env.PUBLIC_ORIGIN).origin
  : lan && ipv4
    ? 'http://' + ipv4 + ':' + port
    : local
if (process.env.PUBLIC_ORIGIN && !roomOrigin.startsWith('https://'))
  throw Error('Set PUBLIC_ORIGIN to the public HTTPS origin.')
const app = express()
app.disable('x-powered-by')
app.use(compression({ level: 2 }))
app.use((_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
  })
  next()
})
const hosted = !!process.env.PUBLIC_ORIGIN
let party = new Party(hosted ? 110 : 200)
app.post('/api/join', express.json({ limit: '40kb' }))
app.use('/api', express.json({ limit: '6kb' }), (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (
    req.method !== 'GET' &&
    (!req.is('application/json') ||
      (req.headers.origin &&
        ![roomOrigin, local, 'http://127.0.0.1:' + port].includes(req.headers.origin)))
  ) {
    return res.status(403).json({ error: 'Use the official event link to join.' })
  }
  party.expire()
  next()
})
const gate = hosted
  ? restrict(app, roomOrigin, () => {
      party = new Party(110)
    })
  : undefined
setInterval(() => {
  gate?.expire()
  party.tick()
}, 1000).unref()
app.post('/api/reply', (req, res) => {
  if (gate && !gate.running()) return gate.scan(res)
  if (!party.receive(req.body?.code, req.body?.draft))
    return res
      .status(400)
      .json({ error: 'Invalid, expired or already used code, or incomplete answers.' })
  res.json({ ok: true })
})
app.get('/api/square', (req, res) => {
  if (!ownerKey.safeParse(req.get('X-Participant')).success)
    return res.status(401).json({ error: 'Reopen the town.' })
  res.json(
    party.snapshot(
      '',
      gate ? gate.tickets.url(roomOrigin) : roomOrigin + '/join',
      roomOrigin + '/bot',
    ),
  )
})
app.use('/api', (req, res, next) => {
  const key = ownerKey.safeParse(req.get('X-Participant'))
  if (!key.success) return res.status(401).json({ error: 'Reopen the event page.' })
  if (gate && (!gate.running() || !gate.tickets.allows(key.data))) return gate.scan(res)
  res.locals.key = key.data
  if (req.path === '/room' || req.path === '/chat' || req.path.startsWith('/chat/')) {
    party.touch(key.data)
    if (party.joined(key.data)) gate?.tickets.renew(key.data)
  }
  next()
})
app.get('/api/room', (_, res) => {
  const room = party.snapshot(res.locals.key, gate ? '' : roomOrigin + '/join', roomOrigin + '/bot')
  // Phones awaiting a reply or still making a card don't render the crowd.
  if (!room.me) room.visitors = []
  res.vary('X-Participant').json(room)
})
app.post('/api/join', (req, res) => {
  const error = party.join(res.locals.key, req.body)
  if (error) return res.status(400).json({ error })
  res.json({ ok: true })
})
app.post('/api/visit', (req, res) => {
  if (!party.visit(res.locals.key, req.body?.area, req.body?.roam))
    return res
      .status(400)
      .json({ error: 'Choose a stop on your route. Edit your card to add one.' })
  res.json({ ok: true })
})
app.post('/api/hello', (req, res) => {
  if (
    typeof req.body?.want !== 'boolean' ||
    !party.hello(res.locals.key, req.body?.target, req.body.want)
  )
    return res.status(400).json({ error: 'This card is no longer available.' })
  res.json({ ok: true })
})
app.get('/api/chat/:target', (req, res) => {
  const chat = party.chat(res.locals.key, req.params.target)
  if (!chat) return res.status(403).json({ error: 'This conversation has ended.' })
  res.vary('X-Participant').json(chat)
})
app.post('/api/chat', (req, res) => {
  if (!party.send(res.locals.key, req.body))
    return res.status(400).json({ error: 'Could not send. Check your chat or wait a moment.' })
  res.json({ ok: true })
})
app.post('/api/encounter', (req, res) => {
  if (!party.control(res.locals.key, req.body?.action, req.body?.target))
    return res.status(400).json({ error: 'This conversation has changed. Refresh the town.' })
  res.json({ ok: true })
})
app.post('/api/leave', (_, res) => {
  party.leave(res.locals.key)
  gate?.tickets.revoke(res.locals.key)
  res.json({ ok: true })
})
app.post('/api/pair', (_, res) => {
  const value = party.pair(res.locals.key)
  if (!value) return res.status(429).json({ error: 'Too many requests. Try again shortly.' })
  res.json(value)
})
app.use('/api', (_, res) => res.status(404).json({ error: 'Unknown endpoint.' }))
const fail: express.ErrorRequestHandler = (_err, _req, res, _next) => {
  res.status(400).json({ error: 'Invalid request.' })
}
app.use('/api', fail)
const server = httpServer(app)
if (dev) {
  const { createServer } = await import('vite')
  const vite = await createServer({
    server: { middlewareMode: true, hmr: { server } },
    appType: 'spa',
  })
  app.use(vite.middlewares)
} else {
  // Cache only public art and fingerprinted build files, never the HTML or guest data.
  app.use('/assets', express.static('dist/assets', { maxAge: '1y', immutable: true }))
  app.use('/town', express.static('dist/town', { maxAge: '1h' }))
  app.use('/grok-bot', express.static('dist/grok-bot', { maxAge: '1h' }))
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  })
  if (gate) {
    const html = readFileSync('dist/index.html', 'utf8').replace(
      '</head>',
      '<meta name="mingle-hosted" content="1"></head>',
    )
    app.get(['/', '/index.html', '/join', '/bot', '/town'], (_, res) => res.type('html').send(html))
  }
  app.use(express.static('dist'))
  app.get(['/join', '/bot', '/town'], (_, res) => res.sendFile('index.html', { root: 'dist' }))
}
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('Projector: ' + local + '   Join: ' + roomOrigin + '/join')
  if (!lan && !process.env.PUBLIC_ORIGIN)
    console.log('Local only. For phones on trusted Wi-Fi run npm run party.')
})
