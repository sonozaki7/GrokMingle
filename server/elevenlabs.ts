/**
 * ElevenLabs integration for TTS and STT (Voice-to-Card).
 * Privacy: Audio plays privately on phone view only. Same text always visible on screen.
 * Uses stock multilingual voice supporting English and Thai.
 * Demo dialogue uses distinct voices per speaker for natural two-agent conversations.
 */

export type SupportedLanguage = 'en' | 'th'
export type DemoSpeaker = 'so' | 'abby' | 'ej' | 'steward'

export interface TTSResult {
  audio: Buffer | null
  error: string | null
}

export interface STTResult {
  text: string | null
  language: SupportedLanguage | null
  error: string | null
}

const TTS_API_URL = 'https://api.elevenlabs.io/v1/text-to-speech'
const STT_API_URL = 'https://api.elevenlabs.io/v1/speech-to-text'

const DEFAULT_VOICE_ID = 'pMsXgVXv3BLzUgSXRplE'
const DEFAULT_MODEL = 'eleven_multilingual_v2'

const SPEAKER_VOICES: Record<DemoSpeaker, string> = {
  so: 'bIHbv24MWmeRgasZH58o',
  abby: 'cgSgspJ2msm6clMCkdW9',
  ej: 'SAz9YHcvj6GT2YYXdXww',
  steward: 'iP95p4xoKVk53GoZ742B',
}

type CacheKey = string
const ttsCache = new Map<CacheKey, { audio: Buffer; expiresAt: number }>()
const TTS_CACHE_TTL_MS = 60 * 60 * 1000
const MAX_TTS_CACHE_SIZE = 200

function makeTTSCacheKey(text: string, voiceId: string): CacheKey {
  return `${voiceId}:${text}`
}

function sanitizeTextForTTS(text: string, maxLen: number): string {
  return text
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

export function isConfigured(): boolean {
  return !!process.env.ELEVENLABS_API_KEY
}

export function getVoiceId(): string {
  return process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID
}

export function getSpeakerVoiceId(speaker: DemoSpeaker): string {
  return SPEAKER_VOICES[speaker] || DEFAULT_VOICE_ID
}

export function isValidSpeaker(speaker: string): speaker is DemoSpeaker {
  return speaker in SPEAKER_VOICES
}

export async function textToSpeech(
  text: string,
  lang: SupportedLanguage = 'en',
  speaker?: DemoSpeaker
): Promise<TTSResult> {
  const sanitized = sanitizeTextForTTS(text, 1000)
  if (!sanitized) {
    return { audio: null, error: 'No text provided.' }
  }

  const apiKey = process.env.ELEVENLABS_API_KEY
  if (!apiKey) {
    return { audio: null, error: 'ElevenLabs integration not configured.' }
  }

  const voiceId = speaker ? getSpeakerVoiceId(speaker) : getVoiceId()
  const cacheKey = makeTTSCacheKey(sanitized, voiceId)

  const cached = ttsCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) {
    return { audio: cached.audio, error: null }
  }

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 30000)

    const response = await fetch(`${TTS_API_URL}/${voiceId}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'xi-api-key': apiKey,
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: sanitized,
        model_id: DEFAULT_MODEL,
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.0,
          use_speaker_boost: true,
        },
      }),
      signal: controller.signal,
    })

    clearTimeout(timeout)

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return { audio: null, error: 'ElevenLabs API key invalid.' }
      }
      if (response.status === 429) {
        return { audio: null, error: 'Rate limit reached. Try again shortly.' }
      }
      return { audio: null, error: `ElevenLabs API error (${response.status}).` }
    }

    const arrayBuffer = await response.arrayBuffer()
    const audio = Buffer.from(arrayBuffer)

    if (ttsCache.size >= MAX_TTS_CACHE_SIZE) {
      const oldest = ttsCache.keys().next().value
      if (oldest) ttsCache.delete(oldest)
    }
    ttsCache.set(cacheKey, { audio, expiresAt: Date.now() + TTS_CACHE_TTL_MS })

    return { audio, error: null }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { audio: null, error: 'Request timed out.' }
    }
    return { audio: null, error: 'Failed to generate audio.' }
  }
}

export async function speechToText(audioBuffer: Buffer): Promise<STTResult> {
  if (!audioBuffer || audioBuffer.length === 0) {
    return { text: null, language: null, error: 'No audio provided.' }
  }

  if (audioBuffer.length > 25 * 1024 * 1024) {
    return { text: null, language: null, error: 'Audio file too large (max 25MB).' }
  }

  const apiKey = process.env.ELEVENLABS_API_KEY
  if (!apiKey) {
    return { text: null, language: null, error: 'ElevenLabs integration not configured.' }
  }

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 60000)

    const formData = new FormData()
    const arrayBuffer = audioBuffer.buffer.slice(
      audioBuffer.byteOffset,
      audioBuffer.byteOffset + audioBuffer.byteLength
    ) as ArrayBuffer
    formData.append('file', new Blob([arrayBuffer], { type: 'audio/webm' }), 'recording.webm')
    formData.append('model_id', 'scribe_v1')

    const response = await fetch(STT_API_URL, {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
      },
      body: formData,
      signal: controller.signal,
    })

    clearTimeout(timeout)

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return { text: null, language: null, error: 'ElevenLabs API key invalid.' }
      }
      if (response.status === 429) {
        return { text: null, language: null, error: 'Rate limit reached. Try again shortly.' }
      }
      return { text: null, language: null, error: `ElevenLabs API error (${response.status}).` }
    }

    const data = await response.json()
    const text = data.text?.trim() || null
    const detectedLang = data.language_code?.slice(0, 2) as SupportedLanguage | undefined
    const language: SupportedLanguage = detectedLang === 'th' ? 'th' : 'en'

    if (!text) {
      return { text: null, language: null, error: 'Could not transcribe audio.' }
    }

    return { text: text.slice(0, 500), language, error: null }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { text: null, language: null, error: 'Request timed out.' }
    }
    return { text: null, language: null, error: 'Failed to transcribe audio.' }
  }
}

export function clearCache(): void {
  ttsCache.clear()
}

export function getCacheSize(): number {
  return ttsCache.size
}
