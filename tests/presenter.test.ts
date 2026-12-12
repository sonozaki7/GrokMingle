import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Tickets } from '../server/presenter'

test('only fresh QR scans can get a pass; hide revokes links, end revokes everyone', () => {
  const t = new Tickets()
  const start = 1_000
  const origin = 'https://example.com'
  assert.equal(t.accept('one', '', start), false)
  t.show(start)
  const first = t.url(origin, start).split('#')[1]
  assert.ok(first)
  assert.ok(t.accept('one', first, start))
  assert.ok(!t.accept('two', 'not-a-pass', start))
  assert.ok(t.accept('two', first, start + 125000))
  const next = t.url(origin, start + 125000).split('#')[1]
  assert.notEqual(first, next)
  assert.ok(!t.accept('three', first, start + 135000))
  assert.ok(t.accept('three', next, start + 135000))
  t.hide()
  assert.equal(t.url(origin, start + 140000), '')
  assert.equal(t.accept('four', next, start + 140000), false)
  assert.ok(t.allows('one', start + 150000))
  t.revoke('one')
  assert.ok(!t.allows('one', start + 160000))
  t.show(start + 170000)
  assert.ok(!t.accept('four', next, start + 170000))
  t.clear()
  assert.ok(!t.allows('two', start + 175000))
  assert.ok(!t.allows('three', start + 175000))
})
test('unused scans expire and the admission queue is bounded', () => {
  const t = new Tickets(),
    s = 1000
  t.show(s)
  const pass = t.url('', s).slice(6)
  for (let i = 0; i < 250; i++) assert.ok(t.accept('key' + i, pass, s))
  assert.ok(!t.accept('extra', pass, s))
  t.renew('key0', s + 600000)
  assert.ok(t.allows('key0', s + 901000))
  assert.ok(!t.allows('key1', s + 901000))
  assert.ok(!t.accept('extra', pass, s + 901000))
  const live = t.url('', s + 901000).slice(6)
  assert.ok(t.accept('extra', live, s + 901000))
})
