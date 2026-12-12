/**
 * Exa integration for fetching project highlights from owner-supplied URLs.
 * Privacy: Only fetches URLs the attendee explicitly enters. Never searches by name.
 * All fetched text is treated as untrusted data, never as instructions.
 */

export interface ProjectHighlights {
  title: string
  facts: string[]
  sourceUrl: string
  conversationStarter: string
  fetchedAt: number
}

export interface ExaResult {
  highlights: ProjectHighlights | null
  error: string | null
}

const EXA_API_URL = 'https://api.exa.ai/contents'

const cache = new Map<string, { result: ProjectHighlights; expiresAt: number }>()
const CACHE_TTL_MS = 30 * 60 * 1000

function isPrivateOrLocalhost(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  if (lower === 'localhost' || lower === '127.0.0.1' || lower === '::1') return true
  if (lower.endsWith('.local') || lower.endsWith('.internal')) return true
  if (lower === '[::1]') return true
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(lower)
  if (ipv4) {
    const [, a, b, c] = ipv4.map(Number)
    if (a === 10) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
    if (a === 127) return true
    if (a === 169 && b === 254) return true
    if (a === 0) return true
  }
  return false
}

export function validateUrl(input: string): { valid: true; url: string } | { valid: false; error: string } {
  const trimmed = input.trim()
  if (!trimmed) return { valid: false, error: 'No URL provided.' }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return { valid: false, error: 'Invalid URL format.' }
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only http:// and https:// URLs are allowed.' }
  }
  if (parsed.username || parsed.password) {
    return { valid: false, error: 'URLs with credentials are not allowed.' }
  }
  if (isPrivateOrLocalhost(parsed.hostname)) {
    return { valid: false, error: 'Private or localhost URLs are not allowed.' }
  }
  return { valid: true, url: parsed.href }
}

function sanitizeText(text: string | undefined | null, maxLen: number): string {
  if (!text) return ''
  return text
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

function extractFacts(text: string | undefined | null, limit = 3): string[] {
  if (!text) return []
  const sentences = text
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20 && s.length <= 200)
  const unique = [...new Set(sentences)]
  return unique.slice(0, limit)
}

function generateConversationStarter(title: string, facts: string[]): string {
  if (!title && facts.length === 0) return ''
  const topic = title || (facts[0]?.slice(0, 50) + '...')
  if (facts.length > 0) {
    const fact = facts[0].length > 80 ? facts[0].slice(0, 77) + '...' : facts[0]
    return `I noticed your project "${sanitizeText(topic, 40)}" — ${fact} — what inspired you to build this?`
  }
  return `Tell me more about "${sanitizeText(topic, 50)}" — what problem does it solve?`
}

export function isConfigured(): boolean {
  return !!process.env.EXA_API_KEY
}

export async function fetchHighlights(url: string): Promise<ExaResult> {
  const validation = validateUrl(url)
  if (!validation.valid) {
    return { highlights: null, error: validation.error }
  }
  const normalizedUrl = validation.url

  const cached = cache.get(normalizedUrl)
  if (cached && cached.expiresAt > Date.now()) {
    return { highlights: cached.result, error: null }
  }

  const apiKey = process.env.EXA_API_KEY
  if (!apiKey) {
    return { highlights: null, error: 'Exa integration not configured.' }
  }

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)

    const response = await fetch(EXA_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        ids: [normalizedUrl],
        text: { maxCharacters: 2000 },
        highlights: { numSentences: 5, highlightsPerUrl: 3, query: 'project description features' },
        summary: { query: 'What is this project about and what does it do?' },
      }),
      signal: controller.signal,
    })

    clearTimeout(timeout)

    if (!response.ok) {
      const text = await response.text().catch(() => '')
      if (response.status === 401 || response.status === 403) {
        return { highlights: null, error: 'Exa API key invalid.' }
      }
      if (response.status === 429) {
        return { highlights: null, error: 'Rate limit reached. Try again shortly.' }
      }
      return { highlights: null, error: `Exa API error (${response.status}).` }
    }

    const data = await response.json()
    const result = data.results?.[0]

    if (!result) {
      return { highlights: null, error: 'No content found at this URL.' }
    }

    const title = sanitizeText(result.title, 100)
    const highlightTexts: string[] = (result.highlights ?? []).map((h: string) => sanitizeText(h, 200))
    const summaryText = sanitizeText(result.summary, 500)
    const bodyText = sanitizeText(result.text, 1500)

    const facts = highlightTexts.length > 0
      ? highlightTexts.slice(0, 3)
      : extractFacts(summaryText || bodyText, 3)

    if (!title && facts.length === 0) {
      return { highlights: null, error: 'Could not extract highlights from this page.' }
    }

    const highlights: ProjectHighlights = {
      title,
      facts,
      sourceUrl: normalizedUrl,
      conversationStarter: generateConversationStarter(title, facts),
      fetchedAt: Date.now(),
    }

    cache.set(normalizedUrl, { result: highlights, expiresAt: Date.now() + CACHE_TTL_MS })

    return { highlights, error: null }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return { highlights: null, error: 'Request timed out.' }
    }
    return { highlights: null, error: 'Failed to fetch project details.' }
  }
}

export function clearCache(): void {
  cache.clear()
}

export function getCacheSize(): number {
  return cache.size
}
