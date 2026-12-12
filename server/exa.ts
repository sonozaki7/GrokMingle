/**
 * Exa integration for fetching profile highlights from owner-supplied social URLs.
 * Privacy: Only fetches URLs the attendee explicitly enters. Never searches by name.
 * All fetched text is treated as untrusted data, never as instructions.
 * 
 * Strategy:
 * 1. Call Exa /contents for submitted URLs
 * 2. For social URLs that fail /contents (X, Instagram often login-walled), 
 *    fallback to Exa /search using extracted handle
 * 3. Merge results from all successful sources
 */

import type { ProjectHighlights, ProfileSource, SocialPlatform } from '../shared/event'

export interface ExaResult {
  highlights: ProjectHighlights | null
  error: string | null
}

export interface MultiUrlRequest {
  urls?: string[]
  url?: string
}

const EXA_CONTENTS_URL = 'https://api.exa.ai/contents'
const EXA_SEARCH_URL = 'https://api.exa.ai/search'

const cache = new Map<string, { result: ProjectHighlights; expiresAt: number }>()
const CACHE_TTL_MS = 30 * 60 * 1000
const MAX_URLS = 4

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

export function detectPlatform(url: string): SocialPlatform {
  const lower = url.toLowerCase()
  if (lower.includes('linkedin.com')) return 'linkedin'
  if (lower.includes('x.com') || lower.includes('twitter.com')) return 'x'
  if (lower.includes('instagram.com')) return 'instagram'
  return 'web'
}

export function extractHandle(url: string, platform: SocialPlatform): string | null {
  try {
    const parsed = new URL(url)
    const path = parsed.pathname.replace(/^\/+|\/+$/g, '')
    const segments = path.split('/').filter(Boolean)
    
    if (platform === 'linkedin' && segments[0] === 'in' && segments[1]) {
      return segments[1]
    }
    if (platform === 'x') {
      if (!segments[0] || ['home', 'explore', 'search', 'settings', 'i', 'notifications', 'messages'].includes(segments[0])) {
        return null
      }
      return segments[0]
    }
    if (platform === 'instagram') {
      if (!segments[0] || ['p', 'explore', 'reels', 'stories', 'accounts', 'direct'].includes(segments[0])) {
        return null
      }
      return segments[0]
    }
    return segments[0] || null
  } catch {
    return null
  }
}

export function normalizeUrl(input: string): string {
  let url = input.trim()
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    url = 'https://' + url
  }
  return url
}

function sanitizeText(text: string | undefined | null, maxLen: number): string {
  if (!text) return ''
  return text
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

function extractFacts(text: string | undefined | null, limit = 4): string[] {
  if (!text) return []
  const sentences = text
    .replace(/[\x00-\x1f\x7f]/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 15 && s.length <= 250)
  const unique = [...new Set(sentences)]
  return unique.slice(0, limit)
}

function generateConversationStarter(title: string, facts: string[], platforms: SocialPlatform[]): string {
  if (!title && facts.length === 0) return ''
  
  const topic = title || (facts[0]?.slice(0, 50) + '...')
  const cleanTopic = sanitizeText(topic, 40)
  
  if (platforms.includes('linkedin') && facts.length > 0) {
    return `I saw on your LinkedIn that you're working on "${cleanTopic}" — what's the most exciting part of that work?`
  }
  if (platforms.includes('x') && facts.length > 0) {
    return `I noticed from your posts about "${cleanTopic}" — what got you interested in that?`
  }
  if (facts.length > 0) {
    const fact = facts[0].length > 60 ? facts[0].slice(0, 57) + '...' : facts[0]
    return `I noticed "${cleanTopic}" — ${fact} — what's the story behind that?`
  }
  return `Tell me more about "${cleanTopic}" — what are you working on?`
}

export function isConfigured(): boolean {
  return !!process.env.EXA_API_KEY
}

interface ContentResult {
  url: string
  platform: SocialPlatform
  title: string
  text: string
  highlights: string[]
  summary: string
  success: boolean
}

async function fetchContents(urls: string[], apiKey: string): Promise<ContentResult[]> {
  if (urls.length === 0) return []
  
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)

    const response = await fetch(EXA_CONTENTS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        ids: urls,
        text: { maxCharacters: 2000 },
        highlights: { numSentences: 5, highlightsPerUrl: 3, query: 'person bio skills projects' },
        summary: { query: 'Who is this person and what do they do?' },
      }),
      signal: controller.signal,
    })

    clearTimeout(timeout)

    if (!response.ok) {
      return urls.map(url => ({
        url,
        platform: detectPlatform(url),
        title: '',
        text: '',
        highlights: [],
        summary: '',
        success: false,
      }))
    }

    const data = await response.json()
    const results: ContentResult[] = []
    
    for (const url of urls) {
      const result = data.results?.find((r: { url?: string; id?: string }) => 
        r.url === url || r.id === url
      )
      
      const hasContent = result && (
        (result.text && result.text.length > 100) ||
        (result.highlights && result.highlights.length > 0) ||
        result.summary
      )
      
      results.push({
        url,
        platform: detectPlatform(url),
        title: sanitizeText(result?.title, 150),
        text: sanitizeText(result?.text, 2000),
        highlights: (result?.highlights ?? []).map((h: string) => sanitizeText(h, 250)),
        summary: sanitizeText(result?.summary, 500),
        success: hasContent,
      })
    }
    
    return results
  } catch {
    return urls.map(url => ({
      url,
      platform: detectPlatform(url),
      title: '',
      text: '',
      highlights: [],
      summary: '',
      success: false,
    }))
  }
}

async function searchForHandle(handle: string, platform: SocialPlatform, apiKey: string): Promise<ContentResult | null> {
  const platformName = platform === 'x' ? 'X Twitter' : platform === 'instagram' ? 'Instagram' : 'LinkedIn'
  const query = `"@${handle}" ${platformName} bio profile`
  
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)

    const response = await fetch(EXA_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({
        query,
        numResults: 3,
        type: 'neural',
        contents: {
          text: { maxCharacters: 2000 },
          highlights: { numSentences: 4, highlightsPerUrl: 2, query: 'bio skills interests projects' },
        },
      }),
      signal: controller.signal,
    })

    clearTimeout(timeout)

    if (!response.ok) return null

    const data = await response.json()
    const results = data.results ?? []
    
    const relevantResults = results.filter((r: { url?: string; text?: string }) => {
      const url = (r.url || '').toLowerCase()
      const text = (r.text || '').toLowerCase()
      const handleLower = handle.toLowerCase()
      
      if (platform === 'x') {
        return (url.includes('x.com') || url.includes('twitter.com')) && 
               (url.includes(handleLower) || text.includes(handleLower) || text.includes('@' + handleLower))
      }
      if (platform === 'instagram') {
        return url.includes('instagram.com') && 
               (url.includes(handleLower) || text.includes(handleLower))
      }
      return text.includes(handleLower)
    })
    
    if (relevantResults.length === 0) return null
    
    const combined = {
      title: '',
      text: '',
      highlights: [] as string[],
    }
    
    for (const r of relevantResults.slice(0, 2)) {
      if (!combined.title && r.title) combined.title = sanitizeText(r.title, 150)
      if (r.text) combined.text += ' ' + sanitizeText(r.text, 1000)
      if (r.highlights) {
        combined.highlights.push(...(r.highlights as string[]).map((h: string) => sanitizeText(h, 250)))
      }
    }
    
    return {
      url: relevantResults[0].url || '',
      platform,
      title: combined.title,
      text: combined.text.trim(),
      highlights: combined.highlights.slice(0, 4),
      summary: '',
      success: combined.text.length > 50 || combined.highlights.length > 0,
    }
  } catch {
    return null
  }
}

export async function fetchHighlights(urlOrUrls: string | string[]): Promise<ExaResult> {
  const urls = Array.isArray(urlOrUrls) ? urlOrUrls : [urlOrUrls]
  
  if (urls.length === 0) {
    return { highlights: null, error: 'No URLs provided.' }
  }
  
  if (urls.length > MAX_URLS) {
    return { highlights: null, error: `Maximum ${MAX_URLS} URLs allowed.` }
  }

  const validatedUrls: { url: string; platform: SocialPlatform }[] = []
  for (const rawUrl of urls) {
    const normalized = normalizeUrl(rawUrl)
    const validation = validateUrl(normalized)
    if (!validation.valid) {
      continue
    }
    validatedUrls.push({
      url: validation.url,
      platform: detectPlatform(validation.url),
    })
  }

  if (validatedUrls.length === 0) {
    return { highlights: null, error: 'No valid URLs provided.' }
  }

  const cacheKey = validatedUrls.map(v => v.url).sort().join('|')
  const cached = cache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) {
    return { highlights: cached.result, error: null }
  }

  const apiKey = process.env.EXA_API_KEY
  if (!apiKey) {
    return { highlights: null, error: 'Exa integration not configured.' }
  }

  const contentResults = await fetchContents(validatedUrls.map(v => v.url), apiKey)
  
  const finalResults: ContentResult[] = []
  const sources: ProfileSource[] = []
  
  for (const result of contentResults) {
    if (result.success) {
      finalResults.push(result)
      sources.push({ platform: result.platform, url: result.url, matched: true })
    } else {
      const handle = extractHandle(result.url, result.platform)
      if (handle && (result.platform === 'x' || result.platform === 'instagram')) {
        const searchResult = await searchForHandle(handle, result.platform, apiKey)
        if (searchResult && searchResult.success) {
          finalResults.push(searchResult)
          sources.push({ platform: result.platform, url: result.url, matched: true })
        } else {
          sources.push({ platform: result.platform, url: result.url, matched: false })
        }
      } else {
        sources.push({ platform: result.platform, url: result.url, matched: false })
      }
    }
  }

  if (finalResults.length === 0) {
    const platforms = sources.map(s => s.platform).join(', ')
    return { 
      highlights: null, 
      error: sources.some(s => s.platform === 'instagram') 
        ? `Could not access profile data. Instagram often requires login. Try LinkedIn or X instead.`
        : `No profile information found for ${platforms}.`
    }
  }

  let title = ''
  const allFacts: string[] = []
  const matchedPlatforms: SocialPlatform[] = sources.filter(s => s.matched).map(s => s.platform)
  
  for (const result of finalResults) {
    if (!title && result.title) {
      title = result.title
    }
    
    if (result.highlights.length > 0) {
      allFacts.push(...result.highlights)
    } else if (result.summary) {
      allFacts.push(...extractFacts(result.summary, 2))
    } else if (result.text) {
      allFacts.push(...extractFacts(result.text, 2))
    }
  }

  const uniqueFacts = [...new Set(allFacts)].slice(0, 4)

  if (!title && uniqueFacts.length === 0) {
    return { highlights: null, error: 'Could not extract profile information.' }
  }

  const highlights: ProjectHighlights = {
    title,
    facts: uniqueFacts,
    sourceUrl: sources.find(s => s.matched)?.url || validatedUrls[0].url,
    sources,
    conversationStarter: generateConversationStarter(title, uniqueFacts, matchedPlatforms),
    fetchedAt: Date.now(),
  }

  cache.set(cacheKey, { result: highlights, expiresAt: Date.now() + CACHE_TTL_MS })

  return { highlights, error: null }
}

export async function fetchMultipleHighlights(request: MultiUrlRequest): Promise<ExaResult> {
  const urls = request.urls || (request.url ? [request.url] : [])
  return fetchHighlights(urls)
}

export function clearCache(): void {
  cache.clear()
}

export function getCacheSize(): number {
  return cache.size
}
