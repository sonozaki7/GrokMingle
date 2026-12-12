// Local crowd burst. Spawns its own loopback server and prints counts and timings only.
import { gunzipSync } from 'node:zlib'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import http from 'node:http'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const count = process.argv.includes('--150') ? 150 : 100
const batch = count
const rounds = 3
const sharing = {
  goal: 'members',
  topics: 'members',
  area: 'mutual',
  offer: 'mutual',
  ask: 'private',
  spark: 'private',
  time: 'mutual',
  mode: 'members',
  link: 'mutual',
}
const agent = new http.Agent({ keepAlive: true, maxSockets: count + 10 })

const key = () => randomBytes(24).toString('hex')
const redact = (text) =>
  text.replace(/[a-f0-9]{16,}/gi, '[redacted]').replace(/https:\/\/\S+/g, '[link]')

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = http.createServer()
    probe.once('error', reject)
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address()
      const port = typeof address === 'object' && address ? address.port : 0
      probe.close(() => resolve(port))
    })
  })
}

async function unusedPort() {
  for (let attempt = 0; attempt < 8; attempt++) {
    const port = await freePort()
    if (port && port !== 4173) return port
  }
  throw new Error('no free loopback port')
}

function percentile(samples, p) {
  const sorted = samples.slice().sort((a, b) => a - b)
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)]
}

function call(port, method, path, { participant, body, tag } = {}) {
  const payload = body === undefined ? null : JSON.stringify(body)
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        agent,
        hostname: '127.0.0.1',
        port,
        path,
        method,
        headers: {
          'Accept-Encoding': 'gzip',
          ...(tag ? { 'If-None-Match': tag } : {}),
          ...(participant ? { 'X-Participant': participant } : {}),
          ...(payload
            ? {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(payload),
                Origin: 'http://127.0.0.1:' + port,
              }
            : {}),
        },
      },
      (res) => {
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => {
          const raw = Buffer.concat(chunks)
          let json = null
          let size = raw.length
          try {
            const decoded = res.headers['content-encoding'] === 'gzip' ? gunzipSync(raw) : raw
            size = decoded.length
            json = JSON.parse(decoded.toString('utf8'))
          } catch {
            json = null
          }
          resolve({ status: res.statusCode, json, bytes: raw.length, size, tag: res.headers.etag })
        })
      },
    )
    req.setTimeout(10000, () => req.destroy(new Error('request timeout')))
    req.on('error', reject)
    if (payload) req.write(payload)
    req.end()
  })
}

function start(port) {
  const env = { ...process.env, PORT: String(port) }
  delete env.PUBLIC_ORIGIN
  const child = spawn(process.execPath, ['--import', 'tsx', 'server/index.ts'], {
    cwd: root,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let log = ''
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('child ready timeout')), 20000)
    const marker = 'Projector: http://localhost:' + port + '   '
    const onData = (chunk) => {
      log = (log + chunk.toString()).slice(-2000)
      if (log.includes(marker)) {
        clearTimeout(timer)
        resolve()
      }
    }
    child.stdout.on('data', onData)
    child.stderr.on('data', onData)
    child.once('error', (err) => {
      clearTimeout(timer)
      reject(err)
    })
    child.once('exit', (code, signal) => {
      clearTimeout(timer)
      reject(new Error('child exited before ready ' + (signal || code)))
    })
  })
  return { child, ready, tail: () => redact(log) }
}

async function stop(child) {
  if (!child || child.exitCode != null || child.signalCode) return
  child.kill('SIGTERM')
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (child.exitCode == null && !child.signalCode) child.kill('SIGKILL')
      resolve()
    }, 2000)
    child.once('exit', () => {
      clearTimeout(timer)
      resolve()
    })
  })
}

function profile(index) {
  const token = randomBytes(6).toString('hex')
  return {
    alias: 'Bot' + String(index).padStart(3, '0'),
    kind: index % 8,
    offer: 'Offer-' + token,
    ask: 'Ask-' + token + '-vault',
    spark: 'Spark-' + token + '-note',
    goal: 'A collaborator',
    topics: ['AI agents'],
    time: 'During the break',
    mode: 'Text first',
    area: 'friends',
    link: 'https://example.com/p/' + token,
    project: true,
    autoChat: true,
    showName: false,
    route: ['friends'],
    roam: false,
    sharing,
    consent: true,
  }
}

function absent(card, field) {
  if (Object.hasOwn(card, field)) throw new Error('visible too soon: ' + field)
}
function present(card, field) {
  if (!Object.hasOwn(card, field) || card[field] === '') throw new Error('missing field: ' + field)
}

async function enroll(port, session) {
  const paired = await call(port, 'POST', '/api/pair', { participant: session.key, body: {} })
  if (paired.status !== 200 || typeof paired.json?.code !== 'string')
    throw new Error('pair rejected')
  const draft = {
    offer: session.profile.offer,
    ask: session.profile.ask,
    spark: session.profile.spark,
  }
  const replied = await call(port, 'POST', '/api/reply', {
    body: { code: paired.json.code, draft },
  })
  if (replied.status !== 200 || replied.json?.ok !== true) throw new Error('reply rejected')
  const joined = await call(port, 'POST', '/api/join', {
    participant: session.key,
    body: session.profile,
  })
  if (joined.status !== 200 || joined.json?.ok !== true) throw new Error('join rejected')
}

async function burst(port, sessions) {
  const samples = await Promise.all(
    sessions.map(async (session) => {
      const started = performance.now()
      const res = await call(port, 'GET', '/api/room', { participant: session.key })
      const ms = performance.now() - started
      if (res.status !== 200 || res.json?.total !== count || res.json?.others?.length !== count - 1)
        throw new Error('room burst failed')
      return { ms, bytes: res.bytes, size: res.size }
    }),
  )
  return {
    p95: percentile(
      samples.map((sample) => sample.ms),
      95,
    ),
    size: samples.reduce((sum, sample) => sum + sample.size, 0),
    bytes: samples.reduce((sum, sample) => sum + sample.bytes, 0),
  }
}

async function rehearse(port) {
  const empty = await call(port, 'GET', '/api/square', { participant: key() })
  if (empty.status !== 200 || empty.json?.total !== 0) throw new Error('room was not empty')
  if (!String(empty.json?.joinUrl || '').startsWith('http://localhost:' + port + '/'))
    throw new Error('unexpected local origin')

  const sessions = Array.from({ length: count }, (_, index) => ({
    key: key(),
    profile: profile(index),
  }))
  for (let offset = 0; offset < sessions.length; offset += batch)
    await Promise.all(
      sessions.slice(offset, offset + batch).map((session) => enroll(port, session)),
    )

  const square = await call(port, 'GET', '/api/square', { participant: key() })
  const visitors = square.json?.visitors
  if (square.status !== 200 || square.json?.total !== count || visitors?.length !== count)
    throw new Error('projector count mismatch')
  if (visitors.some((visitor) => visitor.alias !== ''))
    throw new Error('projector showed a nickname')
  if (Object.keys(visitors[0]).sort().join() !== 'alias,area,id,kind')
    throw new Error('projector field mismatch')
  const pins = JSON.stringify(visitors)
  for (const session of sessions) {
    for (const secret of ['alias', 'offer', 'ask', 'spark', 'link']) {
      if (pins.includes(session.profile[secret]))
        throw new Error('projector leaked a private value')
    }
  }

  // Let the event timer match all phones before comparing ETags.
  await new Promise((resolve) => setTimeout(resolve, 1150))
  const connections = await Promise.all(
    sessions.map(async (session) => {
      const participant = session.key
      const room = await call(port, 'GET', '/api/room', { participant })
      const target = room.json?.encounter
      if (!target) throw new Error('no autonomous chat')
      const log = await call(port, 'GET', '/api/chat/' + target, { participant })
      if (!log.json?.messages[0]?.bot || /Offer-|Spark-|Ask-/.test(JSON.stringify(log.json)))
        throw new Error('missing or private auto-intro')
      return { participant, target }
    }),
  )
  if (new Set(connections.map((c) => c.target)).size !== count) throw new Error('duplicate partner')
  console.log(`${count / 2} two-way encounters opened automatically; all ${count} phones saw a bot intro`)
  const mine = await call(port, 'GET', '/api/room', { participant: sessions[0].key })
  if (
    mine.status !== 200 ||
    mine.json?.total !== count ||
    mine.json?.me?.alias !== sessions[0].profile.alias
  )
    throw new Error('member count mismatch')
  const stable = await call(port, 'GET', '/api/room', {
    participant: sessions[0].key,
    tag: mine.tag,
  })
  if (stable.status !== 304 || stable.bytes !== 0) throw new Error('unchanged room sent a body')
  const peer = mine.json.others.find((card) => card.alias === sessions[1].profile.alias)
  if (!peer) throw new Error('missing peer')
  for (const card of mine.json.others) {
    for (const field of ['link', 'ask', 'spark', 'offer', 'area', 'time']) absent(card, field)
    for (const field of ['goal', 'topics', 'mode']) present(card, field)
    if (card.meeting !== '') throw new Error('meeting before hello')
  }

  const waved = await call(port, 'POST', '/api/hello', {
    participant: sessions[0].key,
    body: { target: peer.id, want: true },
  })
  if (waved.status !== 200 || waved.json?.ok !== true) throw new Error('hello rejected')
  const changed = await call(port, 'GET', '/api/room', {
    participant: sessions[0].key,
    tag: mine.tag,
  })
  if (changed.status !== 200 || !changed.json.others.some((c) => c.invited))
    throw new Error('stale hello')
  const oneWay = await call(port, 'GET', '/api/room', { participant: sessions[1].key })
  const hidden = oneWay.json?.others?.find((card) => card.alias === sessions[0].profile.alias)
  if (!hidden) throw new Error('missing peer')
  absent(hidden, 'link')
  absent(hidden, 'offer')

  const back = await call(port, 'POST', '/api/hello', {
    participant: sessions[1].key,
    body: { target: mine.json.me.id, want: true },
  })
  if (back.status !== 200 || back.json?.ok !== true) throw new Error('hello rejected')
  const mutual = await call(port, 'GET', '/api/room', { participant: sessions[1].key })
  const opened = mutual.json?.others?.find((card) => card.alias === sessions[0].profile.alias)
  if (opened?.link !== sessions[0].profile.link || opened?.offer !== sessions[0].profile.offer)
    throw new Error('mutual fields stayed hidden')
  absent(opened, 'ask')
  absent(opened, 'spark')
  if (!opened.meeting) throw new Error('missing meeting code')

  const again = await call(port, 'GET', '/api/square', { participant: key() })
  const againPins = JSON.stringify(again.json?.visitors ?? [])
  if (againPins.includes(sessions[0].profile.link) || againPins.includes(sessions[0].profile.alias))
    throw new Error('projector changed after hello')

  console.log('accepted ' + count + ' pair/reply/join')
  console.log(
    'projector anonymous ' + visitors.length + '/' + count + ' total ' + square.json.total,
  )
  console.log('privacy private fields hidden; link only after mutual hello')
  for (let round = 1; round <= rounds; round++) {
    const result = await burst(port, sessions)
    if (result.bytes >= result.size) throw new Error('responses are not compressed')
    console.log(
      'round ' +
        round +
        ' p95 ' +
        result.p95.toFixed(1) +
        ' ms, ' +
        count +
        ' reads, ' +
        result.bytes +
        ' compressed bytes / ' +
        result.size +
        ' raw; unchanged refresh: 0 body bytes',
    )
  }
  const writes = await Promise.all(
    connections.map(({ participant, target }, i) =>
      call(port, 'POST', '/api/chat', {
        participant,
        body: { target, text: 'Test line ' + i, nonce: randomBytes(16).toString('hex') },
      }),
    ),
  )
  if (writes.some((r) => !r.json?.ok)) throw new Error('chat write failed')
  await Promise.all(
    connections.map(async ({ participant, target }) => {
      const res = await call(port, 'GET', '/api/chat/' + target, { participant })
      const lines = res.json?.messages.filter((m) => !m.bot)
      if (lines?.length !== 2 || lines[0].mine === lines[1].mine)
        throw new Error('chat delivery failed')
    }),
  )
  await Promise.all(
    connections.map(({ participant }) =>
      call(port, 'POST', '/api/leave', { participant, body: {} }),
    ),
  )
  const gone = await call(port, 'GET', '/api/square', { participant: key() })
  if (gone.json?.total !== 0 || gone.json.chats !== 0) throw new Error('cleanup failed')
  console.log(String(count) + " live messages received in pairs; guests and chats cleared")
}

let child
let port = 0
let tail = () => ''
let timer
try {
  port = await unusedPort()
  const started = start(port)
  child = started.child
  tail = started.tail
  const work = started.ready.then(() => rehearse(port))
  work.catch(() => {})
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('rehearsal timed out')), 45000)
  })
  await Promise.race([work, limit])
} catch (err) {
  console.error('rehearse failed:', err instanceof Error ? err.message : 'error')
  const note = tail()
  if (note.trim()) console.error(note)
  process.exitCode = 1
} finally {
  clearTimeout(timer)
  await stop(child)
  agent.destroy()
}
if (!process.exitCode && port) console.log('server 127.0.0.1:' + port + ' stopped')
