import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Party } from '../server/room'
import { event } from '../shared/event'

const sample = {
  alias: 'Buddy',
  kind: 1,
  offer: 'I can test in Thai',
  ask: 'Teach me to host my app',
  spark: 'Volleyball',
  goal: event.goals[0],
  time: event.times[1],
  mode: event.modes[0],
  topics: [event.topics[1]],
  link: 'https://example.com',
  project: false,
  consent: true,
}
function pair(p: Party, key: string) {
  const { code } = p.pair(key)!
  assert.ok(p.receive(code, { offer: sample.offer, ask: sample.ask, spark: '' }))
}
test('no directory or private answers on projector, separate visibility choice, idempotent edits', () => {
  const party = new Party()
  assert.match(party.join('a', sample)!, /Connect/)
  pair(party, 'a')
  pair(party, 'b')
  const view = (key: string) => party.snapshot(key, '/join', '')
  assert.equal(party.join('a', sample), null)
  assert.deepEqual(view('guest').others, [])
  assert.deepEqual(view('guest').visitors, [])
  assert.equal(party.join('a', { ...sample, project: true }), null)
  assert.equal(view('guest').total, 1)
  assert.deepEqual(Object.keys(view('guest').visitors[0]).sort(), ['alias', 'id', 'kind'])
  assert.ok(party.join('b', sample))
  assert.equal(party.join('b', { ...sample, alias: 'Mango' }), null)
  assert.equal(view('b').others[0].offer, sample.offer)
  const a = view('a').me!.id,
    b = view('b').me!.id
  assert.equal(view('b').others[0].link, '')
  assert.equal(party.hello('nonmember', a, true), false)
  assert.equal(party.hello('a', b, true), true)
  assert.equal(view('a').others[0].link, '')
  assert.equal(view('b').others[0].link, '')
  assert.equal(party.hello('b', a, true), true)
  assert.equal(view('b').others[0].link, sample.link)
  assert.ok(view('b').others[0].meeting)
  assert.equal(view('b').others[0].meeting, view('a').others[0].meeting)
  party.hello('a', b, false)
  assert.equal(view('b').others[0].link, '')
  party.leave('a')
  assert.deepEqual(view('b').others, [])
  party.expire(Date.now() + 8 * 3600000 + 1000)
  assert.equal(view('b').total, 0)
})
test('unapproved, incomplete and malformed submissions do not join', () => {
  const p = new Party()
  pair(p, 'x')
  for (const wrong of [
    { consent: false },
    { alias: ' ' },
    { link: 'javascript:alert(1)' },
    { link: 'https://user:password@example.com' },
    { offer: ' ' },
    { kind: event.bots.length },
    { topics: [] },
    { topics: ['no'] },
    { kind: 1.5 },
    { contact: 'secret' },
  ]) {
    assert.ok(p.join('x', { ...sample, ...wrong }))
  }
  assert.equal(p.snapshot('x', '', '').total, 0)
})
test('a draft is owner-only, bounded, replaceable and cannot publish anything', () => {
  const p = new Party()
  const d = { offer: 'I design', ask: 'Find beta testers', spark: '' }
  const old = p.pair('a')!
  const fresh = p.pair('a')!
  assert.ok(!p.receive(old.code, d))
  assert.ok(!p.receive(fresh.code, { ...d, extra: 'no' }))
  assert.ok(p.receive(fresh.code, d))
  assert.ok(!p.receive(fresh.code, d))
  assert.equal(p.check('b'), null)
  assert.deepEqual(p.check('a'), d)
  assert.equal(p.snapshot('a', '', '').total, 0)
  p.cancel('a')
  assert.equal(p.check('a'), null)
  const last = p.pair('b')!
  p.expire(last.until + 1)
  assert.ok(!p.receive(last.code, d))
})
