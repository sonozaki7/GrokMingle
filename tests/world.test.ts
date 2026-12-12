import { test } from 'node:test'
import assert from 'node:assert/strict'
import { areas, event, suggestRoute, type Area } from '../shared/event'
import { groupLimit, mapCrowd, height, positionBots, spot, walk, width } from '../src/world'

test('a goal picks the first stop; interests add distinct stops rather than duplicate trips', () => {
  assert.deepEqual(suggestRoute('A travel buddy', ['Photography']), [
    'travel',
    'hobbies',
    'friends',
  ])
  assert.deepEqual(suggestRoute('A collaborator', ['AI agents', 'Coding']), [
    'builders',
    'business',
  ])
  for (const goal of event.goals) {
    const route = suggestRoute(goal, ['Local life', 'Music', 'Hiking'])
    assert.equal(new Set(route).size, route.length)
    assert.ok(route.length >= 2 && route.length <= 3)
    for (const area of route) assert.ok(area in spot)
  }
})

test('all routes between north and south use a footbridge', () => {
  const stops = Object.keys(areas) as Area[]
  for (const from of stops)
    for (const to of stops) {
      const path = [spot[from], ...walk(from, to), spot[to]]
      for (let i = 1; i < path.length; i++) {
        const prev = path[i - 1],
          point = path[i]
        if (prev.y < 465 === point.y < 465) continue
        assert.equal(prev.x, point.x)
        assert.ok(point.x === 375 || point.x === 825)
      }
    }
})

test('crowds fit the same map without a page limit or stacked bot centers', () => {
  for (const area of Object.keys(areas) as Area[]) {
    for (const n of [1, 2, 6, 7, 8, 9, 25, 57, 200]) {
      const visitors = Array.from({ length: n }, (_, i) => ({
        id: String(i),
        alias: '',
        kind: i % 8,
        area,
      }))
      const bots = positionBots(visitors)
      assert.deepEqual(
        bots.map((b) => b.id),
        visitors.map((v) => v.id),
      )
      for (const [i, b] of bots.entries()) {
        assert.ok(b.x > b.size / 2 && b.x < width - b.size / 2)
        assert.ok(b.y > b.size / 2 && b.y < height - b.size / 2)
        for (const other of bots.slice(i + 1)) {
          assert.ok(Math.hypot(other.x - b.x, other.y - b.y) > b.size * 0.9)
        }
      }
    }
  }
})

test('150 guests can share the café; every bot is findable and the camera never loses a pin', () => {
  const people = Array.from({ length: 150 }, (_, i) => ({
    id: String(i),
    area: 'friends' as Area,
    alias: '',
    kind: i % 8,
  }))
  const view = mapCrowd(people, undefined, ['148', '149'])
  assert.equal(view.counts.get('friends'), 150)
  assert.equal(view.bots.length, groupLimit)
  assert.equal(new Set(view.bots.map((p) => p.id)).size, groupLimit)
  assert.ok(view.bots.some((p) => p.id === '149'))
  assert.ok(view.bots.some((p) => p.id === '148'))
  const full = mapCrowd(people, 'friends', [])
  assert.deepEqual(
    full.bots.map((p) => p.id),
    people.map((p) => p.id),
  )
  const stops = Object.keys(areas) as Area[]
  people.forEach((p, i) => (p.area = stops[i % 5]))
  const wide = mapCrowd(people, undefined, ['149'])
  assert.equal(wide.bots.length, groupLimit * 5)
  assert.deepEqual([...wide.counts.values()], [30, 30, 30, 30, 30])
  for (const area of stops) {
    assert.equal(mapCrowd(people, area, []).bots.filter((p) => p.area === area).length, 30)
  }
})

test('the 100th guest gets a spot without displacing a followed bot or exposing more than six', () => {
  const guests = Array.from({ length: 100 }, (_, i) => ({
    id: String(i + 1),
    alias: '',
    area: 'travel' as const,
    kind: 0,
  }))
  const overview = mapCrowd(guests, undefined, ['1'], true)
  assert.equal(overview.counts.get('travel'), 100)
  assert.equal(overview.bots.length, 6)
  assert.ok(overview.bots.some(({ id }) => id === '1'))
  assert.ok(overview.bots.some(({ id }) => id === '100'))
  assert.equal(mapCrowd(guests, 'travel', ['1'], true).bots.length, 100)
})
