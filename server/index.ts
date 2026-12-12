import express from 'express'
import compression from 'compression'
import { createServer as httpServer } from 'node:http'
import { networkInterfaces } from 'node:os'
import { Party, ownerKey } from './room'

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
const party = new Party()
setInterval(() => party.expire(), 30000).unref()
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
app.post('/api/reply', (req, res) => {
  if (!party.receive(req.body?.code, req.body?.draft))
    return res
      .status(400)
      .json({ error: 'Invalid, expired or already used code, or incomplete answers.' })
  res.json({ ok: true })
})
app.use('/api', (req, res, next) => {
  const key = ownerKey.safeParse(req.get('X-Participant'))
  if (!key.success) return res.status(401).json({ error: 'Reopen the event page.' })
  res.locals.key = key.data
  next()
})
app.get('/api/square', (_, res) =>
  res.json(party.snapshot('', roomOrigin + '/join', roomOrigin + '/bot')),
)
app.get('/api/room', (_, res) => {
  const room = party.snapshot(res.locals.key, roomOrigin + '/join', roomOrigin + '/bot')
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
app.post('/api/leave', (_, res) => {
  party.leave(res.locals.key)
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
  app.use(express.static('dist'))
  app.get(['/join', '/bot', '/town'], (_, res) => res.sendFile('index.html', { root: 'dist' }))
}
server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('Projector: ' + local + '   Join: ' + roomOrigin + '/join')
  if (!lan && !process.env.PUBLIC_ORIGIN)
    console.log('Local only. For phones on trusted Wi-Fi run npm run party.')
})
