import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Party, purgeMs } from '../server/room'
import { defaultSharing } from '../shared/event'

const intro = { offer: 'I can test a prototype', ask: 'Unshared request', spark: 'Secret phrase' }
const mission = {
  goal: 'A collaborator',
  topics: ['Coding'],
  note: 'Who wants to make an art app?',
}
function guest(p: Party, name: string) {
  const { code } = p.pair(name)!
  assert.ok(p.receive(code, intro))
  assert.equal(
    p.join(name, {
      ...intro,
      alias: name,
      kind: 2,
      goal: 'New friends',
      topics: ['Hiking'],
      consent: true,
      project: true,
      area: 'friends',
      route: ['friends', 'travel'],
      time: '',
      mode: '',
      link: 'https://example.org/' + name,
      sharing: { ...defaultSharing, ask: 'private', offer: 'private' },
    }),
    null,
  )
  return p.snapshot(name, '', '').me!.id
}
function memory() {
  let data: unknown
  return {
    save(value: unknown) {
      data = structuredClone(value)
    },
    clear() {
      data = undefined
    },
    load() {
      return structuredClone(data)
    },
  }
}
test('mobile guidance is a replaceable, private one-use proposal until the member approves', () => {
  const p = new Party()
  assert.equal(p.steerRequest('unjoined'), null)
  guest(p, 'Apple')
  guest(p, 'Bee')
  const a = p.steerRequest('Apple')!,
    b = p.steerRequest('Apple')!
  assert.ok(!p.steerReturn(a.code, mission))
  assert.ok(!p.steerReturn(b.code, { ...mission, link: 'not allowed' }))
  assert.ok(!p.steerReturn(b.code, { ...mission, topics: ['Cooking'] }))
  assert.ok(!p.steerReturn(b.code, { ...mission, note: 'https://example.org' }))
  assert.ok(p.steerReturn(b.code, mission))
  assert.ok(!p.steerReturn(b.code, mission))
  assert.equal(p.snapshot('Apple', '', '').mission, undefined)
  assert.deepEqual(p.snapshot('Apple', '', '').steering?.draft, mission)
  assert.equal(p.snapshot('Bee', '', '').steering, undefined)
  assert.ok(!JSON.stringify(p.snapshot('Bee', '', '')).includes(mission.note))
  assert.ok(p.steer('Apple', mission))
  const approved = p.snapshot('Apple', '', '')
  assert.deepEqual(approved.mission, mission)
  assert.equal(approved.steering, undefined)
  assert.equal(approved.me?.goal, 'New friends')
  assert.deepEqual(approved.me?.route, ['friends', 'travel'])
  assert.ok(p.steer('Apple', null))
  const c = p.steerRequest('Apple')!
  assert.ok(!p.steerReturn(c.code, mission, c.until))
  p.leave('Apple')
  assert.ok(!p.steerReturn(c.code, mission))
})
test('a bot can meet while its owner is away without impersonating presence or giving out contact info', () => {
  const p = new Party()
  const one = guest(p, 'Apple'),
    two = guest(p, 'Bee')
  guest(p, 'Cherry')
  const now = Date.now()
  assert.ok(p.steer('Apple', mission))
  assert.ok(p.after('Apple', true, now))
  assert.ok(p.after('Bee', true, now))
  assert.ok(!p.after('Cherry', 'yes'))
  const later = now + purgeMs + 100
  p.tick(later)
  const view = (k: string) => p.snapshot(k, '', '', later)
  const recap = (k: string) => view(k).afterparty!.introductions
  assert.equal(view('Cherry').me, null)
  assert.equal(view('').visitors.length, 0)
  assert.equal(view('').total, 0)
  assert.equal(view('').afterparty, undefined)
  assert.equal(view('Bee').others.length, 0)
  assert.equal(recap('Apple').length, 1)
  assert.deepEqual(recap('Apple')[0].lines, recap('Bee')[0].lines)
  assert.notEqual(recap('Apple')[0].mineFirst, recap('Bee')[0].mineFirst)
  const lines = recap('Bee')[0].lines.join(' ')
  assert.match(lines, /art app/)
  assert.doesNotMatch(lines, /Unshared|Secret|https:|prototype/)
  assert.ok(p.hello('Apple', two, true, later))
  assert.equal(recap('Bee')[0].link, undefined)
  assert.ok(p.hello('Bee', one, true, later))
  assert.equal(recap('Apple')[0].link, 'https://example.org/Bee')
  assert.ok(recap('Bee')[0].meeting)
  assert.equal(p.lanterns(later), 0)
  p.tick(later + 300000)
  assert.equal(recap('Apple').length, 1)
  assert.ok(p.after('Apple', false, later))
  assert.equal(recap('Bee').length, 0)
  p.tick(now + 86400000)
  assert.equal(p.joined('Bee'), false)
})
test('only consenting cards recover; private prose, photos, draft codes, expired and revoked entries do not', () => {
  const p = new Party(),
    store = memory()
  guest(p, 'Apple')
  guest(p, 'Bee')
  const now = Date.now()
  assert.ok(p.after('Apple', true, now))
  const token = p.steerRequest('Apple')!.code
  p.save(store)
  assert.doesNotMatch(JSON.stringify(store.load()), /Bee|Secret phrase|Unshared request|selfie/)
  assert.ok(!JSON.stringify(store.load()).includes(token))
  const restored = new Party()
  restored.restore(store, now + 3600000)
  assert.equal(restored.joined('Apple'), true)
  assert.equal(restored.joined('Bee'), false)
  assert.equal(restored.snapshot('', '', '', now + 3600000).total, 0)
  assert.equal(restored.laterUntil('Apple'), now + 86400000)
  const expired = memory()
  expired.save(store.load())
  const old = new Party()
  old.restore(expired, now + 86400000)
  assert.equal(expired.load(), undefined)
  restored.leave('Apple')
  restored.save(store)
  assert.equal(store.load(), undefined)
})
test('a hundred opt-ins give each bot up to twelve distinct private recaps, never a self match', () => {
  const p = new Party()
  const keys = Array.from({ length: 100 }, (_, i) => 'Test' + i)
  const ids = keys.map((k) => guest(p, k))
  const now = Date.now()
  for (const key of keys) assert.ok(p.after(key, true, now))
  for (let i = 0; i < 20; i++) p.tick(now + 120000 + i * 121000)
  for (const [index, k] of keys.entries()) {
    const seen = p.snapshot(k, '', '', now + 3000000).afterparty!.introductions.map((i) => i.id)
    assert.ok(seen.length >= 10 && seen.length <= 12)
    assert.equal(seen.length, new Set(seen).size)
    assert.ok(!seen.includes(ids[index]))
  }
})

test('asynchronous intros use a shared approved stop, respecting a stopped route', () => {
  const p = new Party()
  guest(p, 'Apple')
  guest(p, 'Bee')
  const now = Date.now()
  assert.ok(p.visit('Apple', 'travel', false))
  assert.ok(p.visit('Bee', 'friends', false))
  assert.ok(p.after('Apple', true, now))
  assert.ok(p.after('Bee', true, now))
  p.tick(now + 16000)
  assert.equal(p.snapshot('Apple', '', '', now + 16000).afterparty!.introductions.length, 0)
  assert.ok(p.visit('Bee', 'friends', true))
  p.tick(now + 22000)
  for (const name of ['Apple', 'Bee'])
    assert.equal(p.snapshot(name, '', '', now + 22000).afterparty!.introductions[0].area, 'travel')
})
