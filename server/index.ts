import express from 'express'
import compression from 'compression'
import { createServer as httpServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { Party, ownerKey } from './room'
import { restrict } from './presenter'
import { Recovery } from './recovery'
import { configureLive } from './pulse'
import { fetchMultipleHighlights, isConfigured as isExaConfigured } from './exa'
import {
  textToSpeech,
  speechToText,
  isConfigured as isElevenLabsConfigured,
  isValidSpeaker,
  type SupportedLanguage,
  type DemoSpeaker,
} from './elevenlabs'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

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
const rootApp = express()
rootApp.disable('x-powered-by')
const hosted = !!process.env.PUBLIC_ORIGIN
const roomPages = ['/', '/index.html', '/join', '/bot', '/guide', '/town']
function mount(base: string) {
  const testing = !!base
  const app = express()
  const publicBase = roomOrigin + base
  const store =
    hosted && !testing && process.env.GROKMINGLE_STATE_FILE
      ? new Recovery(process.env.GROKMINGLE_STATE_FILE, process.env.GROKMINGLE_STATE_KEY_FILE!)
      : undefined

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
  let party = new Party(hosted ? 110 : 200)
  if (store) party.restore(store)
  let warned = false
  function persist() {
    if (!store) return
    try {
      party.save(store)
      warned = false
    } catch {
      if (!warned) console.warn('Afterparty recovery unavailable; retrying.')
      warned = true
    }
  }
  const makePulse = hosted && !testing ? configureLive() : undefined
  let live = makePulse?.()
  let lastLanterns = 0
  const publicChanges = new Set([
    '/host/start',
    '/join',
    '/visit',
    '/hello',
    '/leave',
    '/encounter',
  ])
  app.post('/api/join', express.json({ limit: '40kb' }))
  app.use('/api', express.json({ limit: '6kb' }), (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (
      req.method !== 'GET' &&
      ((!req.is('application/json') && !(req.path === '/stt' && !hosted && req.is('audio/*'))) ||
        (req.headers.origin &&
          ![roomOrigin, local, 'http://127.0.0.1:' + port].includes(req.headers.origin)))
    ) {
      return res.status(403).json({ error: 'Use the official event link to join.' })
    }
    party.expire()
    if (live && req.method === 'POST' && publicChanges.has(req.path)) {
      const current = live
      res.once('finish', () => {
        if (res.statusCode === 200 && live === current && gate?.running()) {
          lastLanterns = party.lanterns()
          current.change(lastLanterns)
        }
      })
    }
    next()
  })
  const gate = hosted
    ? restrict(
        app,
        roomOrigin,
        () => {
          live?.change(0, true)
          live = makePulse?.()
          lastLanterns = 0
          party = new Party(110)
          if (store) store.clear()
        },
        testing,
        (key) => party.laterUntil(key),
      )
    : undefined
  setInterval(() => {
    gate?.expire()
    party.tick()
    persist()
    if (live && gate?.running()) {
      const count = party.lanterns()
      if (count !== lastLanterns) {
        lastLanterns = count
        live.change(count)
      }
    }
  }, 1000).unref()
  app.post('/api/steer/return', (req, res) => {
    if (gate && !gate.running()) return gate.scan(res)
    if (!party.steerReturn(req.body?.code, req.body?.draft))
      return res
        .status(400)
        .json({ error: 'Check the request and code. A code works once for ten minutes.' })
    res.json({ ok: true })
  })
  app.post('/api/reply', (req, res) => {
    if (gate && !gate.running()) return gate.scan(res)
    if (!party.receive(req.body?.code, req.body?.draft))
      return res
        .status(400)
        .json({ error: 'Invalid, expired or already used code, or incomplete answers.' })
    res.json({ ok: true })
  })
  app.post('/api/tts', async (req, res) => {
    const text = req.body?.text
    const lang = req.body?.lang as SupportedLanguage | undefined
    const speaker = req.body?.speaker as string | undefined
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Text is required.' })
    }
    if (lang && lang !== 'en' && lang !== 'th') {
      return res.status(400).json({ error: 'Invalid language. Use "en" or "th".' })
    }
    const validSpeaker = speaker && isValidSpeaker(speaker) ? (speaker as DemoSpeaker) : undefined
    const result = await textToSpeech(text, lang || 'en', validSpeaker)
    if (result.error || !result.audio) {
      return res.status(result.audio ? 200 : 400).json({ error: result.error })
    }
    res.set('Content-Type', 'audio/mpeg')
    res.set('Cache-Control', 'private, max-age=3600')
    res.send(result.audio)
  })

  let demoScript: unknown = null
  app.get('/api/demo/script', (_, res) => {
    if (!demoScript) {
      try {
        const scriptPath = join(process.cwd(), 'src/demo/script.json')
        demoScript = JSON.parse(readFileSync(scriptPath, 'utf-8'))
      } catch {
        return res.status(404).json({ error: 'Demo script not found.' })
      }
    }
    res.json(demoScript)
  })

  app.get('/api/square', (req, res) => {
    if (!ownerKey.safeParse(req.get('X-Participant')).success)
      return res.status(401).json({ error: 'Reopen the town.' })
    const room = party.snapshot(
      '',
      gate ? gate.tickets.url(publicBase) : publicBase + '/join',
      publicBase + '/bot',
    )
    if (live) room.live = live.link
    res.json(room)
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
    const room = party.snapshot(
      res.locals.key,
      gate ? '' : publicBase + '/join',
      publicBase + '/bot',
    )
    // Phones awaiting a reply or still making a card don't render the crowd.
    if (!room.me) room.visitors = []
    else if (live) room.live = live.link
    res.vary('X-Participant').json(room)
  })
  app.post('/api/steer/request', (_req, res) => {
    const ticket = party.steerRequest(res.locals.key)
    if (!ticket) return res.status(403).json({ error: 'Join the town first.' })
    res.json(ticket)
  })
  app.post('/api/steer/:mode', (req, res) => {
    if (
      !['apply', 'clear'].includes(req.params.mode) ||
      !party.steer(res.locals.key, req.params.mode === 'clear' ? null : (req.body ?? {}))
    )
      return res
        .status(400)
        .json({
          error:
            'Choose one goal, one to three interests and a short note without links or contact details.',
        })
    res.json({ ok: true })
  })
  app.post('/api/afterparty', (req, res) => {
    if (!party.after(res.locals.key, req.body?.enabled))
      return res
        .status(400)
        .json({ error: 'To enable introductions, choose a shared stop in your card settings.' })
    persist()
    res.json({ ok: true })
  })
  app.post('/api/join', (req, res) => {
    const error = party.join(res.locals.key, req.body)
    if (error) return res.status(400).json({ error })
    persist()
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
    persist()
    gate?.tickets.revoke(res.locals.key)
    res.json({ ok: true })
  })
  app.post('/api/pair', (_, res) => {
    const value = party.pair(res.locals.key)
    if (!value) return res.status(429).json({ error: 'Too many requests. Try again shortly.' })
    res.json(value)
  })

  app.get('/api/capabilities', (_, res) => {
    res.json({
      exaConfigured: isExaConfigured(),
      elevenLabsConfigured: isElevenLabsConfigured(),
    })
  })

  app.post('/api/exa/enrich', async (req, res) => {
    const urls = req.body?.urls
    const url = req.body?.url

    if (!urls && (!url || typeof url !== 'string' || !url.trim())) {
      return res.status(400).json({ error: 'URL or URLs required.' })
    }
    if (urls && (!Array.isArray(urls) || urls.length === 0)) {
      return res.status(400).json({ error: 'URLs must be a non-empty array.' })
    }

    const result = await fetchMultipleHighlights({ urls, url })
    if (result.error) {
      return res.status(result.highlights ? 200 : 400).json(result)
    }
    res.json(result)
  })

  app.post(
    '/api/stt',
    express.raw({ type: ['audio/*', 'application/octet-stream'], limit: '25mb' }),
    async (req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        return res.status(400).json({ error: 'Audio data is required.' })
      }
      const result = await speechToText(req.body)
      if (result.error) {
        return res.status(result.text ? 200 : 400).json(result)
      }
      res.json(result)
    },
  )

  app.use('/api', (_, res) => res.status(404).json({ error: 'Unknown endpoint.' }))
  const fail: express.ErrorRequestHandler = (_err, _req, res, _next) => {
    res.status(400).json({ error: 'Invalid request.' })
  }
  app.use('/api', fail)
  // Separate state, host sessions, QR passes, callbacks and participant keys.
  rootApp.use(base || '/', app)
}
mount('/test')
mount('')
const app = rootApp
const pages = roomPages.flatMap((p) => [p, '/test' + p]).concat('/test')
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
  if (hosted) {
    const html = readFileSync('dist/index.html', 'utf8').replace(
      '</head>',
      '<meta name="mingle-hosted" content="1"></head>',
    )
    app.get(pages, (_, res) => res.type('html').send(html))
  }
  app.use(express.static('dist'))
  app.get(pages, (_, res) => res.sendFile('index.html', { root: 'dist' }))
}
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('Projector: ' + local + '   Join: ' + roomOrigin + '/join')
  if (!lan && !process.env.PUBLIC_ORIGIN)
    console.log('Local only. For phones on trusted Wi-Fi run npm run party.')
})
