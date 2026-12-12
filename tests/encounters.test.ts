import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { Party, awayMs, purgeMs } from '../server/room'
import { defaultSharing } from '../shared/event'

const card = {
  kind: 2,
  offer: 'hidden offer',
  ask: 'hidden ask',
  spark: 'private icebreaker',
  topics: ['Design'],
  goal: 'New friends',
  area: 'friends',
  time: '',
  mode: '',
  link: 'https://example.org/only-after-mutual',
  project: true,
  sharing: defaultSharing,
  consent: true,
  autoChat: true,
}
const join = (p: Party, name: string, edits: Record<string, unknown> = {}) => {
  const { code } = p.pair(name)!
  assert.ok(p.receive(code, { offer: card.offer, ask: card.ask, spark: card.spark }))
  assert.equal(p.join(name, { ...card, alias: name, ...edits }), null)
  return p.snapshot(name, '', '').me!
}
const nonce = () => randomBytes(16).toString('hex')

test('crossing paths starts two speaking agents without a hello; no hidden fields or phantom replies', () => {
  const p = new Party()
  const a = join(p, 'Mango')
  const b = join(p, 'Rambutan')
  const c = join(p, 'Coconut', { autoChat: false })
  const now = Date.now()
  p.tick(now)
  assert.equal(p.snapshot(a.alias, '', '').encounter, b.id)
  assert.equal(p.snapshot(b.alias, '', '').encounter, a.id)
  assert.equal(p.snapshot(c.alias, '', '').encounter, undefined)
  assert.equal(p.snapshot('', '', '').encounter, undefined)
  assert.equal(p.chat(c.alias, b.id), null)
  assert.equal(p.chat('', a.id), null)
  assert.equal(p.chat(a.alias, b.mapId), null)
  assert.equal(p.send(c.alias, { target: a.id, text: 'no', nonce: nonce() }), false)
  assert.equal(p.chat(a.alias, b.id)!.messages.length, 1)
  for (let i = 0; i < 9; i++) p.tick(now + 5000 * i)
  const log = p.chat(a.alias, b.id)!.messages
  assert.deepEqual(
    log.map((m) => m.mine),
    [true, false, true, false],
  )
  assert.ok(log.every((m) => m.bot))
  assert.match(log[0].text, /Design/)
  assert.deepEqual(
    p.chat(b.alias, a.id)!.messages.map((m) => m.id),
    log.map((m) => m.id),
  )
  assert.doesNotMatch(JSON.stringify(log), /hidden|private|example.org/)
  assert.equal(p.snapshot(a.alias, '', '').others[0].meeting, '')
  assert.doesNotMatch(
    JSON.stringify(p.snapshot('', '', '')),
    /Mango|Rambutan|Design|hidden|example.org/,
  )
})
test('both owners can steer; a human message stops bots and retries never duplicate the line', () => {
  const p = new Party(),
    a = join(p, 'Lime'),
    b = join(p, 'Tea')
  const now = Date.now()
  p.tick(now)
  assert.ok(p.send(b.alias, { target: a.id, nonce: nonce(), direction: 'time' }, now))
  assert.match(p.chat(a.alias, b.id)!.messages.at(-1)!.text, /time/)
  p.tick(now + 5000)
  assert.ok(p.chat(b.alias, a.id)!.messages.at(-1)!.bot)
  assert.ok(p.send(a.alias, { target: b.id, nonce: nonce(), direction: 'activity' }, now + 5000))
  const line = { target: a.id, text: 'I have time at the break.', nonce: nonce() }
  assert.ok(p.send(b.alias, line, now + 5100))
  assert.ok(p.send(b.alias, line, now + 5200))
  p.tick(now + 15000)
  const log = p.chat(a.alias, b.id)!.messages
  assert.equal(log.filter((m) => m.text === line.text).length, 1)
  assert.equal(log.at(-1)!.bot, false)
  for (const wrong of [
    { text: ' ' },
    { text: 'x'.repeat(361) },
    { nonce: '1' },
    { direction: 'time' },
    { direction: 'fake', text: '' },
    { bot: true },
  ])
    assert.equal(p.send(b.alias, { ...line, ...wrong }), false)
  let accepted = 0
  for (let i = 0; i < 20; i++)
    if (p.send(a.alias, { target: b.id, text: 'Hi', nonce: nonce() })) accepted++
  assert.ok(accepted > 0 && accepted < 10)
})
test('different districts, no consent and private area cannot start a chat; next and pause revoke access', () => {
  const p = new Party(),
    a = join(p, 'Kiwi'),
    b = join(p, 'Pomelo', { route: ['travel', 'friends'], area: 'travel' })
  const c = join(p, 'Berry', { sharing: { ...defaultSharing, area: 'private' }, autoChat: false })
  assert.ok(
    p.join(c.alias, { ...card, alias: c.alias, sharing: { ...defaultSharing, area: 'private' } }),
  )
  assert.equal(p.control(c.alias, 'resume', undefined), false)
  p.tick()
  assert.equal(p.chat(a.alias, b.id), null)
  assert.ok(p.visit(b.alias, 'friends'))
  p.tick()
  assert.ok(p.chat(a.alias, b.id))
  assert.equal(p.control(a.alias, 'next', c.id), false)
  assert.ok(p.control(a.alias, 'pause', undefined))
  assert.equal(p.chat(b.alias, a.id), null)
  assert.ok(p.control(a.alias, 'resume', undefined))
  p.tick()
  assert.ok(p.control(b.alias, 'next', a.id))
  p.tick()
  assert.equal(p.chat(b.alias, a.id), null)
  assert.equal(p.send(a.alias, { target: b.id, text: 'after goodbye', nonce: nonce() }), false)
})
test('a temporary loss hides the bot and closes chat, return restores the card, prolonged inactivity erases it', () => {
  const p = new Party(),
    a = join(p, 'Oat'),
    b = join(p, 'Rice')
  const now = Date.now()
  p.tick(now)
  assert.ok(p.hello(a.alias, b.id, true))
  assert.ok(p.hello(b.alias, a.id, true))
  p.touch(a.alias, now + awayMs - 1000)
  p.tick(now + awayMs)
  const square = p.snapshot('', '', '', now + awayMs)
  assert.equal(square.total, 1)
  assert.equal(square.visitors[0].id, a.mapId)
  assert.equal(p.chat(a.alias, b.id, now + awayMs), null)
  assert.equal(p.hello(a.alias, b.id, true, now + awayMs), false)
  p.touch(b.alias, now + awayMs + 1000)
  assert.equal(p.snapshot(b.alias, '', '', now + awayMs + 1000).me?.id, b.id)
  p.tick(now + awayMs + 1000)
  assert.ok(p.chat(a.alias, b.id, now + awayMs + 1000))
  const later = now + awayMs + 1000 + purgeMs
  p.tick(later)
  p.touch(b.alias, later)
  assert.equal(p.snapshot(b.alias, '', '', later).me, null)
  assert.equal(p.snapshot('', '', '', later).total, 0)
})
test('disconnect, edit, and leaving erase the encounter and prevent stale writes', () => {
  for (const action of ['disconnect', 'edit', 'leave']) {
    const p = new Party(),
      a = join(p, 'A'),
      b = join(p, 'B')
    p.tick()
    assert.ok(p.hello(a.alias, b.id, true))
    assert.ok(p.hello(b.alias, a.id, true))
    assert.ok(p.send(a.alias, { target: b.id, text: 'old text', nonce: nonce() }))
    if (action === 'disconnect') assert.ok(p.hello(b.alias, a.id, false))
    if (action === 'edit') assert.equal(p.join(a.alias, { ...card, alias: 'A2' }), null)
    if (action === 'leave') p.leave(a.alias)
    assert.equal(p.chat(b.alias, a.id), null)
    assert.equal(p.send(a.alias, { target: b.id, text: 'after', nonce: nonce() }), false)
    assert.ok(!p.snapshot(b.alias, '', '').others[0]?.meeting)
    p.tick()
    assert.doesNotMatch(JSON.stringify(p.chat(b.alias, a.id)), /old text/)
  }
})
test('selfie uploads reject oversized and non-thumbnail payloads without replacing a card', () => {
  const p = new Party(),
    a = join(p, 'A')
  for (const selfie of [
    'data:image/svg+xml;base64,eA==',
    'data:image/jpeg;base64,/9j/2Q==',
    'a'.repeat(25000),
    42,
  ])
    assert.ok(p.join(a.alias, { ...card, alias: 'bad', selfie }))
  assert.equal(p.snapshot(a.alias, '', '').me!.alias, 'A')
})
test('an owner can add approved context, which the bot shares once and its partner responds to', () => {
  const p = new Party(),
    a = join(p, 'Ant'),
    b = join(p, 'Bee')
  const t = Date.now()
  p.tick(t)
  const edit = {
    target: b.id,
    nonce: nonce(),
    direction: 'context',
    text: 'Ask about a coffee break at 3.',
  }
  assert.ok(p.send(a.alias, edit, t))
  assert.ok(p.send(a.alias, edit, t))
  p.tick(t + 5000)
  const lines = p.chat(b.alias, a.id)!.messages
  assert.equal(lines.length, 3)
  assert.match(lines[1].text, /coffee break at 3/)
  assert.match(lines[2].text, /time/)
  assert.equal(lines[2].mine, true)
  assert.doesNotMatch(JSON.stringify(p.snapshot('', '', '')), /coffee break/)
})
test('a late arrival can meet a free bot without interrupting an owner-steered chat', () => {
  const p = new Party(),
    a = join(p, 'A'),
    b = join(p, 'B')
  const t = Date.now()
  p.tick(t)
  const c = join(p, 'C')
  for (let i = 1; i <= 11; i++) p.tick(t + 5000 * i)
  const peer = p.snapshot(c.alias, '', '', t + 55000).encounter
  assert.ok(peer)
  assert.ok(p.send(c.alias, { target: peer, nonce: nonce(), direction: 'help' }, t + 55000))
  for (const name of [a.alias, b.alias, c.alias]) p.touch(name, t + 60000)
  p.tick(t + 120000)
  assert.equal(p.snapshot(c.alias, '', '', t + 120000).encounter, peer)
  assert.equal(p.snapshot('', '', '', t + 120000).chats, 1)
})
