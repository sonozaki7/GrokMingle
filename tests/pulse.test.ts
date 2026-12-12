import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHmac, randomBytes } from 'node:crypto'
import { Party, awayMs } from '../server/room'
import { defaultSharing, event } from '../shared/event'
import { defineTestApp } from 'convex-test'
import { signingText, type Pulse } from '../shared/pulse'
import schema from '../convex/schema'
import * as pulse from '../convex/pulse'
import { LivePulse, publisher } from '../server/pulse'

const { createTest, api } = defineTestApp({ schema }).defineModules({ pulse })
test('signed room events cannot be forged, replayed, or read from another room', async (ctx) => {
  ctx.mock.timers.enable({ apis: ['setTimeout'] })
  const t = createTest()
  const key = randomBytes(32).toString('hex')
  const before = process.env.PULSE_SIGNING_KEY
  process.env.PULSE_SIGNING_KEY = key
  try {
    const channel = randomBytes(24).toString('hex')
    const frame = { channel, at: Date.now(), revision: 1, lanterns: 0, closed: false }
    const signed = (p: Pulse) => ({
      ...p,
      signature: createHmac('sha256', key).update(signingText(p)).digest('hex'),
    })
    const watch = () => t.query(api.pulse.watch, { channel })
    assert.equal(await watch(), null)
    await assert.rejects(t.mutation(api.pulse.publish, { ...signed(frame), lanterns: 4 }))
    await assert.rejects(
      t.mutation(api.pulse.publish, signed({ ...frame, at: Date.now() - 80_000 })),
    )
    assert.equal(await t.mutation(api.pulse.publish, signed(frame)), true)
    assert.equal(
      await t.mutation(api.pulse.publish, signed({ ...frame, revision: 3, lanterns: 2 })),
      true,
    )
    assert.equal(await t.mutation(api.pulse.publish, signed(frame)), false)
    assert.deepEqual(await watch(), { revision: 3, lanterns: 2 })
    assert.equal(await t.query(api.pulse.watch, { channel: randomBytes(24).toString('hex') }), null)
    assert.equal(
      await t.mutation(api.pulse.publish, signed({ ...frame, revision: 4, closed: true })),
      true,
    )
    assert.equal(await watch(), null)
    assert.equal(await t.mutation(api.pulse.publish, signed({ ...frame, revision: 5 })), false)
    await t.finishAllScheduledFunctions(() => ctx.mock.timers.tick(10 * 60 * 60 * 1000))
    assert.equal(await t.run((ctx) => ctx.db.query('pulses').unique()), null)
  } finally {
    if (before === undefined) delete process.env.PULSE_SIGNING_KEY
    else process.env.PULSE_SIGNING_KEY = before
  }
})

test('publisher coalesces bursts and cannot reopen after close', async () => {
  const frames: Pulse[] = []
  const live = new LivePulse('https://test.convex.cloud', async (frame) => frames.push(frame))
  for (let i = 0; i < 100; i++) live.change(i)
  await new Promise((resolve) => setTimeout(resolve, 480))
  assert.equal(frames.length, 1)
  assert.equal(frames[0].lanterns, 99)
  assert.deepEqual(Object.keys(frames[0]).sort(), [
    'at',
    'channel',
    'closed',
    'lanterns',
    'revision',
  ])
  live.change(0, true)
  live.change(4)
  await new Promise((resolve) => setTimeout(resolve, 480))
  assert.equal(frames.length, 2)
  assert.equal(frames[1].closed, true)
  assert.throws(() => publisher('https://other.example', randomBytes(32).toString('hex')))
})

test('lanterns count unique active mutual pairs with two map opt-ins only', () => {
  const party = new Party()
  const draft = { offer: 'Review UI', ask: 'Try a signup', spark: '' }
  function join(alias: string, project: boolean) {
    const ticket = party.pair(alias)!
    assert.ok(party.receive(ticket.code, draft))
    assert.equal(
      party.join(alias, {
        ...draft,
        alias,
        project,
        kind: 1,
        goal: event.goals[0],
        topics: [event.topics[0]],
        time: '',
        mode: '',
        link: '',
        sharing: defaultSharing,
        consent: true,
      }),
      null,
    )
    return party.snapshot(alias, '', '').me!.id
  }
  const a = join('A', true),
    b = join('B', true),
    c = join('C', false)
  assert.ok(party.hello('A', b, true))
  assert.equal(party.lanterns(), 0)
  assert.ok(party.hello('B', a, true))
  assert.ok(party.hello('B', a, true))
  assert.ok(party.hello('A', c, true))
  assert.ok(party.hello('C', a, true))
  assert.equal(party.snapshot('', '', '').lanterns, 1)
  assert.equal(party.lanterns(Date.now() + awayMs + 1), 0)
  assert.ok(party.hello('B', a, false))
  assert.equal(party.lanterns(), 0)
  party.hello('B', a, true)
  party.hello('A', b, true)
  party.leave('B')
  assert.equal(party.lanterns(), 0)
})
