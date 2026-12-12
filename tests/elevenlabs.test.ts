import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import {
  textToSpeech,
  speechToText,
  isConfigured,
  getVoiceId,
  clearCache,
  getCacheSize,
} from '../server/elevenlabs'

test('isConfigured returns false when ELEVENLABS_API_KEY is not set', () => {
  const original = process.env.ELEVENLABS_API_KEY
  delete process.env.ELEVENLABS_API_KEY
  assert.equal(isConfigured(), false)
  if (original) process.env.ELEVENLABS_API_KEY = original
})

test('isConfigured returns true when ELEVENLABS_API_KEY is set', () => {
  const original = process.env.ELEVENLABS_API_KEY
  process.env.ELEVENLABS_API_KEY = 'test-key'
  assert.equal(isConfigured(), true)
  if (original) process.env.ELEVENLABS_API_KEY = original
  else delete process.env.ELEVENLABS_API_KEY
})

test('getVoiceId returns custom voice when ELEVENLABS_VOICE_ID is set', () => {
  const originalKey = process.env.ELEVENLABS_API_KEY
  const originalVoice = process.env.ELEVENLABS_VOICE_ID
  process.env.ELEVENLABS_VOICE_ID = 'custom-voice-id'

  assert.equal(getVoiceId(), 'custom-voice-id')

  if (originalVoice) process.env.ELEVENLABS_VOICE_ID = originalVoice
  else delete process.env.ELEVENLABS_VOICE_ID
  if (originalKey) process.env.ELEVENLABS_API_KEY = originalKey
})

test('getVoiceId returns default voice when ELEVENLABS_VOICE_ID is not set', () => {
  const originalVoice = process.env.ELEVENLABS_VOICE_ID
  delete process.env.ELEVENLABS_VOICE_ID

  const voiceId = getVoiceId()
  assert.ok(voiceId.length > 0)

  if (originalVoice) process.env.ELEVENLABS_VOICE_ID = originalVoice
})

test('textToSpeech returns error when API key is not configured', async () => {
  const original = process.env.ELEVENLABS_API_KEY
  delete process.env.ELEVENLABS_API_KEY
  clearCache()

  const result = await textToSpeech('Hello world', 'en')
  assert.equal(result.audio, null)
  assert.ok(result.error?.includes('not configured'))

  if (original) process.env.ELEVENLABS_API_KEY = original
})

test('textToSpeech returns error for empty text', async () => {
  const original = process.env.ELEVENLABS_API_KEY
  process.env.ELEVENLABS_API_KEY = 'test-key'
  clearCache()

  const result = await textToSpeech('', 'en')
  assert.equal(result.audio, null)
  assert.ok(result.error?.includes('No text'))

  const result2 = await textToSpeech('   ', 'en')
  assert.equal(result2.audio, null)

  if (original) process.env.ELEVENLABS_API_KEY = original
  else delete process.env.ELEVENLABS_API_KEY
})

test('textToSpeech caches successful responses', async () => {
  const original = process.env.ELEVENLABS_API_KEY
  process.env.ELEVENLABS_API_KEY = 'test-key'
  clearCache()

  const mockAudio = Buffer.from('fake-audio-data')
  const originalFetch = globalThis.fetch
  let fetchCallCount = 0
  globalThis.fetch = mock.fn(async () => {
    fetchCallCount++
    return new Response(mockAudio, {
      status: 200,
      headers: { 'Content-Type': 'audio/mpeg' },
    })
  }) as typeof fetch

  const text = 'Test text ' + Date.now()
  const result1 = await textToSpeech(text, 'en')
  assert.ok(result1.audio)
  assert.equal(fetchCallCount, 1)

  const result2 = await textToSpeech(text, 'en')
  assert.ok(result2.audio)
  assert.equal(fetchCallCount, 1)

  globalThis.fetch = originalFetch
  if (original) process.env.ELEVENLABS_API_KEY = original
  else delete process.env.ELEVENLABS_API_KEY
})

test('textToSpeech handles API errors gracefully', async () => {
  const original = process.env.ELEVENLABS_API_KEY
  process.env.ELEVENLABS_API_KEY = 'test-key'
  clearCache()

  const originalFetch = globalThis.fetch
  globalThis.fetch = mock.fn(async () => {
    return new Response('Rate limited', { status: 429 })
  }) as typeof fetch

  const result = await textToSpeech('Test ' + Date.now(), 'en')
  assert.equal(result.audio, null)
  assert.ok(result.error?.includes('Rate limit'))

  globalThis.fetch = originalFetch
  if (original) process.env.ELEVENLABS_API_KEY = original
  else delete process.env.ELEVENLABS_API_KEY
})

test('textToSpeech supports Thai language', async () => {
  const original = process.env.ELEVENLABS_API_KEY
  process.env.ELEVENLABS_API_KEY = 'test-key'
  clearCache()

  const mockAudio = Buffer.from('thai-audio-data')
  const originalFetch = globalThis.fetch
  let capturedBody: string | undefined
  globalThis.fetch = mock.fn(async (url, init) => {
    capturedBody = init?.body as string
    return new Response(mockAudio, {
      status: 200,
      headers: { 'Content-Type': 'audio/mpeg' },
    })
  }) as typeof fetch

  const result = await textToSpeech('สวัสดี', 'th')
  assert.ok(result.audio)
  assert.ok(capturedBody?.includes('สวัสดี'))

  globalThis.fetch = originalFetch
  if (original) process.env.ELEVENLABS_API_KEY = original
  else delete process.env.ELEVENLABS_API_KEY
})

test('speechToText returns error when API key is not configured', async () => {
  const original = process.env.ELEVENLABS_API_KEY
  delete process.env.ELEVENLABS_API_KEY

  const result = await speechToText(Buffer.from('fake-audio'))
  assert.equal(result.text, null)
  assert.ok(result.error?.includes('not configured'))

  if (original) process.env.ELEVENLABS_API_KEY = original
})

test('speechToText returns error for empty audio', async () => {
  const original = process.env.ELEVENLABS_API_KEY
  process.env.ELEVENLABS_API_KEY = 'test-key'

  const result = await speechToText(Buffer.alloc(0))
  assert.equal(result.text, null)
  assert.ok(result.error?.includes('No audio'))

  if (original) process.env.ELEVENLABS_API_KEY = original
  else delete process.env.ELEVENLABS_API_KEY
})

test('speechToText returns error for oversized audio', async () => {
  const original = process.env.ELEVENLABS_API_KEY
  process.env.ELEVENLABS_API_KEY = 'test-key'

  const oversizedBuffer = Buffer.alloc(26 * 1024 * 1024)
  const result = await speechToText(oversizedBuffer)
  assert.equal(result.text, null)
  assert.ok(result.error?.includes('too large'))

  if (original) process.env.ELEVENLABS_API_KEY = original
  else delete process.env.ELEVENLABS_API_KEY
})

test('speechToText handles API errors gracefully', async () => {
  const original = process.env.ELEVENLABS_API_KEY
  process.env.ELEVENLABS_API_KEY = 'test-key'

  const originalFetch = globalThis.fetch
  globalThis.fetch = mock.fn(async () => {
    return new Response('Unauthorized', { status: 401 })
  }) as typeof fetch

  const result = await speechToText(Buffer.from('fake-audio'))
  assert.equal(result.text, null)
  assert.ok(result.error?.includes('API key invalid'))

  globalThis.fetch = originalFetch
  if (original) process.env.ELEVENLABS_API_KEY = original
  else delete process.env.ELEVENLABS_API_KEY
})

test('speechToText extracts text and detects language', async () => {
  const original = process.env.ELEVENLABS_API_KEY
  process.env.ELEVENLABS_API_KEY = 'test-key'

  const originalFetch = globalThis.fetch
  globalThis.fetch = mock.fn(async () => {
    return new Response(
      JSON.stringify({ text: 'Hello world', language_code: 'en' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  }) as typeof fetch

  const result = await speechToText(Buffer.from('fake-audio'))
  assert.equal(result.text, 'Hello world')
  assert.equal(result.language, 'en')
  assert.equal(result.error, null)

  globalThis.fetch = originalFetch
  if (original) process.env.ELEVENLABS_API_KEY = original
  else delete process.env.ELEVENLABS_API_KEY
})

test('speechToText detects Thai language', async () => {
  const original = process.env.ELEVENLABS_API_KEY
  process.env.ELEVENLABS_API_KEY = 'test-key'

  const originalFetch = globalThis.fetch
  globalThis.fetch = mock.fn(async () => {
    return new Response(
      JSON.stringify({ text: 'สวัสดี', language_code: 'th' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  }) as typeof fetch

  const result = await speechToText(Buffer.from('fake-audio'))
  assert.equal(result.text, 'สวัสดี')
  assert.equal(result.language, 'th')

  globalThis.fetch = originalFetch
  if (original) process.env.ELEVENLABS_API_KEY = original
  else delete process.env.ELEVENLABS_API_KEY
})

test('clearCache clears the TTS cache', () => {
  clearCache()
  assert.equal(getCacheSize(), 0)
})
