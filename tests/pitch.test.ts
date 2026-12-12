import test from 'node:test'
import assert from 'node:assert/strict'
import script from '../src/demo/script.json'
import { cues, socialUrls, saveBrief, saveClip } from '../scripts/pitch'
import { areas, event } from '../shared/event'

test('presentation clips map to unique cues and two alternating speakers per scene', () => {
  const names = new Set(script.cast.map((c) => c.id))
  assert.equal(names.size, 4)
  for (const c of script.cast) {
    assert.ok(c.home in areas)
    assert.ok(event.bots[c.kind])
  }
  const ids = new Set(cues.map((c) => c.id))
  assert.equal(ids.size, cues.length)
  assert.equal(script.scenes.length, 3, 'should have exactly 3 scenes')
  for (const scene of script.scenes) {
    assert.equal(new Set(scene.turns.map((t) => t.speaker)).size, 2)
    assert.equal(scene.turns.length, 4, 'each scene should have 4 turns')
    assert.equal(typeof scene.matched, 'boolean', 'scene must have matched field')
    for (const [i, turn] of scene.turns.entries()) {
      assert.ok(names.has(turn.speaker))
      assert.match(turn.id, /^[a-z]+-\d\d$/)
      assert.notEqual(turn.speaker, scene.turns[i - 1]?.speaker)
      assert.ok(turn.text.length > 0 && turn.text.length <= 200)
    }
  }
})

test('no-match scenes have reason and detail, match scenes have meet/opener/code', () => {
  for (const scene of script.scenes) {
    if (scene.matched) {
      assert.ok('meet' in scene && typeof scene.meet === 'string')
      assert.ok('opener' in scene && typeof scene.opener === 'string')
      assert.ok('code' in scene && typeof scene.code === 'string')
    } else {
      assert.ok('reason' in scene && typeof scene.reason === 'string')
      assert.ok('detail' in scene && typeof scene.detail === 'string')
    }
  }
})

test('the local media helper requires three distinct public links and rejects bad outputs before writing', () => {
  const urls = {
    DEMO_SOCIAL_1: 'https://example.org/a',
    DEMO_SOCIAL_2: 'https://example.org/b',
    DEMO_SOCIAL_3: 'https://example.org/c',
  }
  assert.deepEqual(socialUrls(urls), Object.values(urls))
  for (const v of [
    '',
    urls.DEMO_SOCIAL_1,
    'http://example.org/c',
    'https://login@example.org/c',
    'https://example.org/c?key=sample',
  ])
    assert.throws(() => socialUrls({ ...urls, DEMO_SOCIAL_3: v }))
  assert.throws(() => saveBrief('See https://example.org'))
  assert.throws(() => saveBrief(''))
  assert.throws(() => saveClip('../not-a-cue', Buffer.alloc(3000)))
  assert.throws(() => saveClip('vibe-01', Buffer.from('not audio')))
})
