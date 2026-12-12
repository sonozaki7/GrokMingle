// EJ's local adapter: no provider calls or credentials reach the browser here.
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import script from '../src/demo/script.json'

export const cues = script.scenes.flatMap((scene) => scene.turns)
const output = fileURLToPath(new URL('../src/demo/ready/', import.meta.url))

export function socialUrls(env: NodeJS.ProcessEnv = process.env) {
  const urls = [1, 2, 3].map((n) => {
    const field = 'DEMO_SOCIAL_' + n
    try {
      const url = new URL(env[field] || '')
      if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)
        throw Error()
      return url.href
    } catch {
      throw Error(field + ' needs a public HTTPS profile without login details, query or fragment.')
    }
  })
  if (new Set(urls).size !== 3) throw Error('Provide three distinct approved profile URLs.')
  return urls
}

// Call after So approves the one sentence to project. Never pass raw search results.
export function saveBrief(summary: string) {
  const text = summary.trim()
  if (!text || text.length > 128 || /https?:|www\.|@|[\r\n]/i.test(text))
    throw Error('Use one approved sentence (max 128 characters), no URLs, handles or email.')
  mkdirSync(output, { recursive: true })
  writeFileSync(resolve(output, 'so.json'), JSON.stringify({ summary: text }))
}

export function saveClip(id: string, bytes: Uint8Array) {
  if (!cues.some((c) => c.id === id)) throw Error('Unknown script line')
  const mp3 = Buffer.from(bytes)
  if (
    mp3.length < 512 ||
    (mp3.toString('ascii', 0, 3) !== 'ID3' && !(mp3[0] === 255 && (mp3[1] & 224) === 224))
  )
    throw Error('Expected MP3 audio')
  mkdirSync(output, { recursive: true })
  writeFileSync(resolve(output, id + '.mp3'), mp3)
}
