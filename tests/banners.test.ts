import { test } from 'node:test'
import assert from 'node:assert/strict'
import { banners } from '../src/banners'
import { width, height } from '../src/world'

test('the event roster has one distinct, reachable stand for every partner', () => {
  const roster = [
    'Grok Bot',
    'CMU · Faculty of Economics',
    '9 Siblings',
    'Van Sweet Stroopwafels',
    'Hummus Garden',
    'Box Coffee',
    'Monsoon Tea',
    'Amazing Thailand',
    'depa',
    'ETHChiangmai',
    'Alt Co-Living',
    'Nomad Summit',
    'Pratintip Artist Perfumes',
    'Nomad’s Ark',
    'AI Humans',
    'tibor.io',
    'Exa',
    'Convex',
    'ElevenLabs',
    'Mexty',
    'WellNest',
    'SpaceXSI',
    'Cursor',
  ]
  for (const name of roster) assert.equal(banners.filter((b) => b.name === name).length, 1, name)
  for (const [i, b] of banners.entries()) {
    assert.ok(b.x >= 21.5 && b.x <= width - 21.5 && b.y >= 41 && b.y <= height - 41, b.name)
    for (const other of banners.slice(i + 1)) {
      assert.ok(
        Math.abs(other.x - b.x) >= 43 || Math.abs(other.y - b.y) >= 82,
        b.name + ' overlaps ' + other.name,
      )
    }
  }
})
