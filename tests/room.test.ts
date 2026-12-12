import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Party, dwellMs } from '../server/room'
import { areas, event } from '../shared/event'

// Old cards spread every answer to members and blanked the link until both
// people waved. Match that with an explicit per-field choice. Hidden fields
// are now omitted, not returned as empty strings.
const memberSharing = {
  goal: 'members',
  topics: 'members',
  area: 'members',
  offer: 'members',
  ask: 'members',
  spark: 'members',
  time: 'members',
  mode: 'members',
  link: 'mutual',
} as const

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
  showName: true,
  sharing: memberSharing,
  consent: true,
}
function pair(p: Party, key: string) {
  const { code } = p.pair(key)!
  assert.ok(p.receive(code, { offer: sample.offer, ask: sample.ask, spark: '' }))
}
function omitted(card: object, field: string) {
  assert.equal(Object.hasOwn(card, field), false)
}
function noLeak(value: unknown, secret: string) {
  assert.equal(JSON.stringify(value).includes(secret), false)
}
test('no directory or private answers on projector, separate visibility choice, idempotent edits', () => {
  const party = new Party()
  assert.match(party.join('a', sample)!, /Connect/)
  pair(party, 'a')
  pair(party, 'b')
  const view = (key: string) => party.snapshot(key, '/join', '')
  assert.equal(party.join('a', sample), null)
  const intro = view('a').me!.id
  assert.deepEqual(view('guest').others, [])
  assert.deepEqual(view('guest').visitors, [])
  assert.equal(party.join('a', { ...sample, project: true }), null)
  assert.equal(view('a').me!.id, intro)
  assert.notEqual(view('a').me!.mapId, intro)
  assert.equal(view('guest').total, 1)
  assert.equal(view('a').me!.area, 'friends')
  assert.deepEqual(view('guest').visitors, [
    { id: view('a').me!.mapId, alias: sample.alias, kind: sample.kind, area: 'friends' },
  ])
  assert.ok(party.join('b', sample))
  assert.equal(party.join('b', { ...sample, alias: 'Mango' }), null)
  assert.equal(view('b').others[0].offer, sample.offer)
  const a = view('a').me!.id,
    b = view('b').me!.id
  omitted(view('b').others[0], 'link')
  noLeak(view('b').others, sample.link)
  assert.equal(party.hello('nonmember', a, true), false)
  assert.equal(party.hello('b', view('a').me!.mapId, true), false)
  assert.equal(party.hello('a', b, true), true)
  omitted(view('a').others[0], 'link')
  omitted(view('b').others[0], 'link')
  assert.equal(party.hello('b', a, true), true)
  assert.equal(view('b').others[0].link, sample.link)
  assert.equal(view('b').others[0].id, a)
  noLeak(view('guest').visitors, sample.link)
  assert.ok(view('b').others[0].meeting)
  assert.equal(view('b').others[0].meeting, view('a').others[0].meeting)
  party.hello('a', b, false)
  omitted(view('b').others[0], 'link')
  noLeak(view('b').others, sample.link)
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
    { area: 'campus' },
    { area: 'Friends' },
    { contact: 'secret' },
    { sharing: undefined },
    { sharing: { ...memberSharing, link: 'members' } },
    { sharing: { ...memberSharing, goal: 'public' } },
    { sharing: { goal: 'private' } },
    { route: [] },
    { route: ['friends', 'friends'] },
    { route: ['campus'] },
    { roam: 'yes' },
  ]) {
    assert.ok(p.join('x', { ...sample, ...wrong }))
  }
  assert.equal(p.snapshot('x', '', '').total, 0)
  noLeak(p.snapshot('x', '', ''), 'password')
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
test('area is validated, shared or hidden, and legacy cards default to friends', () => {
  assert.deepEqual(Object.keys(areas), ['friends', 'builders', 'business', 'travel', 'hobbies'])
  assert.deepEqual(Object.values(areas), ['Friends', 'Builders', 'Business', 'Travel', 'Hobbies'])
  const party = new Party()
  const view = (key: string) => party.snapshot(key, '/join', '')
  pair(party, 'shared')
  pair(party, 'hidden')
  for (const area of Object.keys(areas)) {
    assert.equal(party.join('shared', { ...sample, area, project: true }), null)
    assert.equal(view('shared').me!.area, area)
  }
  assert.deepEqual(view('guest').visitors, [
    { id: view('shared').me!.mapId, alias: sample.alias, kind: sample.kind, area: 'hobbies' },
  ])
  assert.ok(party.join('shared', { ...sample, area: 'campus', project: true }))
  assert.equal(view('shared').me!.area, 'hobbies')
  assert.equal(view('guest').visitors[0].area, 'hobbies')
  assert.equal(party.join('shared', { ...sample, project: true }), null)
  assert.equal(view('shared').me!.area, 'friends')
  assert.deepEqual(view('shared').me!.route, ['friends'])
  assert.equal(view('shared').me!.roam, false)
  assert.deepEqual(view('guest').visitors, [
    { id: view('shared').me!.mapId, alias: sample.alias, kind: sample.kind, area: 'friends' },
  ])
  assert.equal(
    party.join('hidden', { ...sample, alias: 'Quiet', area: 'business', project: false }),
    null,
  )
  assert.equal(view('hidden').me!.area, 'business')
  assert.equal(view('shared').others.find((card) => card.alias === 'Quiet')!.area, 'business')
  assert.equal(
    view('guest').visitors.some((visitor) => visitor.alias === 'Quiet'),
    false,
  )
  assert.deepEqual(Object.keys(view('guest').visitors[0]).sort(), ['alias', 'area', 'id', 'kind'])
  assert.equal(party.join('shared', { ...sample, area: 'travel', project: false }), null)
  assert.equal(view('shared').me!.area, 'travel')
  assert.deepEqual(view('guest').visitors, [])
  assert.equal(view('hidden').others[0].area, 'travel')
  assert.equal(view('hidden').others[0].offer, sample.offer)
})
test('visit moves a joined bot along its approved route without publishing anyone else or resetting privacy', () => {
  const party = new Party()
  const view = (key: string) => party.snapshot(key, '/join', '')
  const route = ['friends', 'travel', 'hobbies', 'business']
  assert.equal(party.visit('a', 'travel'), false)
  pair(party, 'a')
  pair(party, 'b')
  assert.equal(party.visit('a', 'travel'), false)
  assert.equal(party.join('a', { ...sample, project: true, route }), null)
  assert.equal(party.join('b', { ...sample, alias: 'Mango', project: false, route }), null)
  assert.deepEqual(view('a').me!.route, route)
  assert.equal(party.visit('a', 'campus'), false)
  assert.equal(party.visit('a', 'Travel'), false)
  assert.equal(party.visit('a', 'builders'), false)
  assert.equal(view('a').me!.area, 'friends')
  assert.equal(party.visit('a', 'travel'), true)
  assert.equal(view('a').me!.area, 'travel')
  assert.equal(view('a').me!.project, true)
  assert.deepEqual(view('guest').visitors, [
    { id: view('a').me!.mapId, alias: sample.alias, kind: sample.kind, area: 'travel' },
  ])
  const a = view('a').me!.id
  const b = view('b').me!.id
  assert.equal(party.hello('a', b, true), true)
  assert.equal(party.hello('b', a, true), true)
  assert.equal(view('a').others[0].link, sample.link)
  assert.equal(party.visit('b', 'hobbies'), true)
  assert.equal(view('b').me!.area, 'hobbies')
  assert.equal(view('b').me!.project, false)
  assert.equal(view('guest').visitors.length, 1)
  assert.equal(view('guest').visitors[0].alias, sample.alias)
  assert.equal(party.visit('a', 'business'), true)
  assert.equal(view('a').me!.area, 'business')
  assert.equal(view('a').others[0].link, sample.link)
  assert.equal(view('a').others[0].area, 'hobbies')
  assert.equal(view('guest').visitors[0].area, 'business')
  assert.equal(view('guest').visitors[0].id, view('a').me!.mapId)
})
test('member, mutual and private fields follow unlock, undo and edits', () => {
  const party = new Party()
  const view = (key: string) => party.snapshot(key, '/join', '')
  const sharing = {
    goal: 'members',
    topics: 'members',
    area: 'mutual',
    offer: 'mutual',
    ask: 'private',
    spark: 'private',
    time: 'mutual',
    mode: 'members',
    link: 'private',
  } as const
  const secretAsk = 'locker combination 42'
  const secretSpark = 'backup token violet'
  const secretLink = 'https://example.com/user-token-secret'
  const mutualOffer = 'I can review a pitch'
  const owner = {
    ...sample,
    alias: 'Owner',
    offer: mutualOffer,
    ask: secretAsk,
    spark: secretSpark,
    link: secretLink,
    sharing,
    project: true,
  }
  pair(party, 'owner')
  pair(party, 'peer')
  assert.equal(party.join('owner', owner), null)
  assert.equal(party.join('peer', { ...sample, alias: 'Peer', sharing }), null)
  const ownerId = view('owner').me!.id
  const peerId = view('peer').me!.id
  const card = () => view('peer').others[0]
  const outsiders = () => ({
    guest: view('guest'),
    cards: view('peer').others,
    map: view('peer').visitors,
  })
  assert.equal(card().goal, sample.goal)
  assert.equal(card().mode, sample.mode)
  assert.deepEqual(card().topics, sample.topics)
  for (const field of ['area', 'offer', 'ask', 'spark', 'time', 'link']) omitted(card(), field)
  assert.equal(view('guest').visitors[0].area, 'friends')
  noLeak(outsiders(), secretAsk)
  noLeak(outsiders(), secretSpark)
  noLeak(outsiders(), secretLink)
  noLeak(outsiders(), mutualOffer)
  assert.equal(party.hello('owner', peerId, true), true)
  assert.equal(view('owner').others[0].invited, true)
  omitted(card(), 'offer')
  omitted(card(), 'link')
  assert.equal(party.hello('peer', ownerId, true), true)
  assert.equal(card().offer, mutualOffer)
  assert.equal(card().time, sample.time)
  assert.equal(card().area, 'friends')
  omitted(card(), 'ask')
  omitted(card(), 'spark')
  omitted(card(), 'link')
  noLeak(outsiders(), secretAsk)
  noLeak(outsiders(), secretSpark)
  noLeak(view('guest'), secretLink)
  noLeak(view('guest'), mutualOffer)
  party.hello('peer', ownerId, false)
  omitted(card(), 'offer')
  omitted(card(), 'time')
  omitted(card(), 'area')
  assert.equal(party.hello('peer', ownerId, true), true)
  omitted(card(), 'offer') // Disconnect now revokes both grants, not just the caller's.
  assert.equal(party.hello('owner', peerId, true), true)
  assert.equal(card().offer, mutualOffer)
  assert.ok(party.join('owner', { ...owner, link: 'https://user:password@example.com' }))
  assert.equal(view('owner').me!.link, secretLink)
  assert.equal(card().offer, mutualOffer)
  noLeak(view('peer').others, 'password')
  noLeak(view('guest'), 'password')
  const editedAsk = 'new vault phrase'
  const editedOffer = 'I can host office hours'
  assert.equal(
    party.join('owner', { ...owner, offer: editedOffer, ask: editedAsk, goal: event.goals[1] }),
    null,
  )
  assert.equal(view('owner').me!.id, ownerId)
  assert.equal(card().goal, event.goals[1])
  assert.equal(card().invited, false)
  omitted(card(), 'offer')
  omitted(card(), 'link')
  noLeak(outsiders(), editedAsk)
  noLeak(outsiders(), secretSpark)
  noLeak(outsiders(), secretLink)
  assert.equal(party.hello('owner', peerId, true), true)
  assert.equal(party.hello('peer', ownerId, true), true)
  assert.equal(card().offer, editedOffer)
  omitted(card(), 'ask')
  noLeak(view('guest'), editedOffer)
  noLeak(view('guest'), editedAsk)
})
test('a public bot can be anonymous, omit the nickname choice, or leave the map', () => {
  const party = new Party()
  const view = (key: string) => party.snapshot(key, '/join', '')
  pair(party, 'anon')
  pair(party, 'named')
  pair(party, 'out')
  const { showName: _shown, ...withoutNameChoice } = sample
  assert.equal(
    party.join('anon', { ...withoutNameChoice, alias: 'HiddenBot', project: true }),
    null,
  )
  assert.equal(view('anon').me!.showName, false)
  assert.deepEqual(view('guest').visitors, [
    { id: view('anon').me!.mapId, alias: '', kind: sample.kind, area: 'friends' },
  ])
  noLeak(view('guest'), 'HiddenBot')
  assert.equal(
    party.join('anon', { ...sample, alias: 'HiddenBot', showName: false, project: true }),
    null,
  )
  assert.equal(view('guest').visitors[0].alias, '')
  noLeak(view('guest'), 'HiddenBot')
  assert.equal(
    party.join('named', { ...sample, alias: 'Shown', showName: true, project: true }),
    null,
  )
  assert.equal(
    view('guest').visitors.find((visitor) => visitor.id === view('named').me!.mapId)!.alias,
    'Shown',
  )
  assert.equal(
    party.join('out', { ...sample, alias: 'Lurker', showName: true, project: false }),
    null,
  )
  assert.equal(
    view('guest').visitors.some((visitor) => visitor.alias === 'Lurker'),
    false,
  )
  noLeak(view('guest'), 'Lurker')
  assert.equal(view('named').others.find((card) => card.alias === 'HiddenBot')!.alias, 'HiddenBot')
  assert.equal(view('named').others.find((card) => card.alias === 'Lurker')!.alias, 'Lurker')
})
test('invalid sharing, routes and visits do not publish or move a bot', () => {
  const party = new Party()
  const view = (key: string) => party.snapshot(key, '/join', '')
  pair(party, 'x')
  for (const body of [
    { ...sample, sharing: { ...memberSharing, link: 'members' } },
    { ...sample, sharing: { ...memberSharing, ask: 'world' } },
    { ...sample, sharing: { ...memberSharing, extra: 'no' } },
    { ...sample, route: ['friends', 'friends'] },
    { ...sample, route: [] },
    { ...sample, route: ['nope'] },
    { ...sample, roam: 'yes' },
  ]) {
    assert.match(String(party.join('x', body)), /sharing|https:\/\//)
  }
  assert.equal(
    party.join('x', { ...sample, route: ['travel', 'hobbies'] }),
    'Choose a starting point on your route.',
  )
  assert.equal(
    party.join('x', { ...sample, area: 'builders', route: ['friends', 'travel'] }),
    'Choose a starting point on your route.',
  )
  assert.equal(view('x').total, 0)
  assert.equal(party.join('x', { ...sample, roam: true, project: true }), null)
  assert.equal(view('x').me!.roam, false)
  assert.deepEqual(view('x').me!.route, ['friends'])
  const now = Date.now()
  assert.equal(party.snapshot('x', '/join', '', now + 3 * dwellMs).me!.area, 'friends')
  assert.equal(party.visit('x', 'friends', true), false)
  assert.equal(party.visit('x', 'hobbies'), false)
  assert.equal(party.visit('x', 'hobbies', 'yes'), false)
  assert.equal(view('x').me!.area, 'friends')
  assert.equal(view('guest').visitors[0].area, 'friends')
  assert.equal(
    party.join('x', { ...sample, area: 'travel', route: ['travel', 'hobbies'], project: true }),
    null,
  )
  assert.equal(view('x').me!.area, 'travel')
  assert.equal(party.visit('x', 'builders'), false)
  assert.equal(party.visit('x', 'hobbies', 'yes'), false)
  assert.equal(party.visit('x', 'hobbies', null), false)
  assert.equal(party.visit('missing', 'hobbies'), false)
  assert.equal(view('x').me!.area, 'travel')
  assert.equal(view('x').me!.roam, false)
  assert.equal(view('guest').visitors[0].area, 'travel')
  assert.equal(party.visit('x', 'hobbies'), true)
  assert.equal(view('x').me!.area, 'hobbies')
  assert.equal(view('guest').visitors[0].area, 'hobbies')
  assert.equal(view('guest').visitors[0].id, view('x').me!.mapId)
})
test('snapshot time advances, pauses and expires an approved route for the owner and the projector', () => {
  const party = new Party()
  const route = ['travel', 'hobbies', 'business'] as const
  const at = (key: string, now: number) => party.snapshot(key, '/join', '', now)
  pair(party, 'owner')
  pair(party, 'watch')
  const before = Date.now()
  assert.equal(
    party.join('owner', {
      ...sample,
      alias: 'Rover',
      area: route[0],
      route: [...route],
      roam: true,
      project: true,
    }),
    null,
  )
  const after = Date.now()
  assert.equal(party.join('watch', { ...sample, alias: 'Watch', project: false }), null)
  const mapId = at('owner', after).me!.mapId
  assert.equal(at('owner', after).me!.roam, true)
  assert.deepEqual(at('owner', after).me!.route, [...route])
  assert.equal(at('owner', after).me!.area, route[0])
  for (let step = 0; step < route.length + 1; step++) {
    const now = after + step * dwellMs
    const stop = route[step % route.length]
    assert.equal(at('owner', now).me!.area, stop)
    assert.equal(at('guest', now).visitors[0].area, stop)
    assert.equal(at('guest', now).visitors[0].id, mapId)
    assert.equal(at('watch', now).others[0].area, stop)
  }
  assert.equal(party.visit('owner', 'hobbies', false), true)
  const paused = Date.now()
  party.touch('owner', paused + 3 * dwellMs)
  party.touch('watch', paused + 3 * dwellMs)
  assert.equal(at('owner', paused + 5 * dwellMs).me!.roam, false)
  assert.equal(at('owner', paused + 5 * dwellMs).me!.area, 'hobbies')
  assert.equal(at('guest', paused + 5 * dwellMs).visitors[0].area, 'hobbies')
  assert.equal(at('watch', paused + 5 * dwellMs).others[0].area, 'hobbies')
  assert.equal(party.visit('owner', 'hobbies', true), true)
  const live = Date.now()
  assert.equal(at('owner', live).me!.area, 'hobbies')
  assert.equal(at('guest', live).visitors[0].area, 'hobbies')
  assert.equal(at('owner', live + dwellMs).me!.area, 'business')
  assert.equal(at('guest', live + dwellMs).visitors[0].area, 'business')
  assert.equal(at('watch', live + dwellMs).others[0].area, 'business')
  assert.equal(at('owner', live + 2 * dwellMs).me!.area, 'travel')
  assert.equal(at('guest', live + 2 * dwellMs).visitors[0].area, 'travel')
  // Keep the two phones active so this still tests the absolute eight-hour cap.
  for (let t = before + 60000; t < before + 8 * 3600000; t += 60000) {
    party.touch('owner', t)
    party.touch('watch', t)
  }
  assert.equal(at('owner', before + 8 * 3600000 - 1).total, 2)
  assert.equal(at('guest', before + 8 * 3600000 - 1).visitors.length, 1)
  const expiry = Date.now() + 8 * 3600000
  assert.equal(at('guest', expiry).total, 0)
  assert.deepEqual(at('guest', expiry).visitors, [])
  assert.equal(at('owner', expiry).me, null)
  assert.equal(at('watch', expiry).me, null)
})

test('roaming honors an approved starting point; unpublishing a name breaks the old map link', () => {
  const party = new Party()
  pair(party, 'test')
  const body = {
    ...sample,
    route: ['travel', 'builders', 'business'],
    area: 'builders',
    roam: true,
    project: true,
  }
  assert.equal(party.join('test', body), null)
  const now = Date.now()
  const first = party.snapshot('', '', '', now).visitors[0]
  assert.equal(first.area, 'builders')
  assert.equal(party.snapshot('', '', '', now + dwellMs).visitors[0].area, 'business')
  assert.equal(party.join('test', { ...body, offer: 'Updated skill' }), null)
  assert.equal(party.snapshot('', '', '').visitors[0].id, first.id)
  assert.equal(party.join('test', { ...body, showName: false }), null)
  const anon = party.snapshot('', '', '').visitors[0]
  assert.notEqual(anon.id, first.id)
  assert.equal(anon.alias, '')
})

test('a quick setup can skip availability and meetup style without guessing them', () => {
  const p = new Party()
  pair(p, 'a')
  assert.ok(p.join('a', { ...sample, time: 'Any time', mode: '' }))
  assert.ok(p.join('a', { ...sample, time: '', mode: 'Any way' }))
  assert.equal(p.join('a', { ...sample, time: '', mode: '' }), null)
  assert.equal(p.snapshot('a', '', '').me?.time, '')
  assert.equal(p.snapshot('a', '', '').me?.mode, '')
})

test('a private profile link also keeps its fetched facts and source URLs out of mutual cards', () => {
  const party = new Party()
  const highlights = {
    title: 'Only the owner sees this',
    facts: ['Test fact'],
    sourceUrl: 'https://example.com/source',
    conversationStarter: 'Ask about the project',
    fetchedAt: 42,
  }
  pair(party, 'a')
  pair(party, 'b')
  const view = (key: string) => party.snapshot(key, '', '')
  assert.equal(
    party.join('a', {
      ...sample,
      projectHighlights: highlights,
      sharing: { ...memberSharing, link: 'private' },
    }),
    null,
  )
  assert.equal(party.join('b', { ...sample, alias: 'Plum' }), null)
  assert.ok(party.hello('a', view('b').me!.id, true))
  assert.ok(party.hello('b', view('a').me!.id, true))
  assert.ok(view('b').others[0].meeting)
  assert.deepEqual(view('a').me!.projectHighlights, highlights)
  omitted(view('b').others[0], 'projectHighlights')
  noLeak(view('b'), highlights.sourceUrl)
  noLeak(view(''), highlights.title)
})
