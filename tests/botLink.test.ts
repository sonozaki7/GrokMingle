import { test } from 'node:test'
import assert from 'node:assert/strict'
import { botLaunchUrl, parseIntro } from '../src/botLink'

test('the Grok web launcher and direct app handoff preserve the same request', () => {
  const prompt = 'เชียงใหม่ + art & code? #1 /test/bot'
  const bridge = new URL(botLaunchUrl(prompt))
  const app = new URL(botLaunchUrl(prompt, true))
  assert.equal(bridge.origin + bridge.pathname, 'https://cursor.com/grok-bot/link/v1/prompt')
  assert.equal(app.protocol, 'grokbot:')
  for (const url of [bridge, app]) assert.deepEqual([...url.searchParams], [['text', prompt]])
})
test('a pasted reply accepts a wrapped draft, not bot-supplied profile settings', () => {
  assert.deepEqual(parseIntro('Here you go: {"offer":"Art","ask":"Help","project":true}'), {
    offer: 'Art',
    ask: 'Help',
    spark: '',
  })
  assert.throws(() => parseIntro('not a draft'), SyntaxError)
})
