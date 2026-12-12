import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import {
  validateUrl,
  detectPlatform,
  extractHandle,
  normalizeUrl,
  fetchHighlights,
  fetchMultipleHighlights,
  clearCache,
  isConfigured,
  getCacheSize,
} from '../server/exa'

test('validateUrl rejects invalid URLs', () => {
  assert.equal(validateUrl('').valid, false)
  assert.equal(validateUrl('not-a-url').valid, false)
  assert.equal(validateUrl('ftp://example.com').valid, false)
  assert.equal(validateUrl('javascript:alert(1)').valid, false)
  assert.equal(validateUrl('file:///etc/passwd').valid, false)
})

test('validateUrl rejects URLs with credentials', () => {
  const result = validateUrl('https://user:pass@example.com')
  assert.equal(result.valid, false)
  if (!result.valid) {
    assert.ok(result.error.includes('credentials'))
  }
})

test('validateUrl blocks localhost and private IP SSRF targets', () => {
  const ssrfTargets = [
    'http://localhost/admin',
    'http://127.0.0.1:8080/secret',
    'http://192.168.1.1/router',
    'http://10.0.0.1/internal',
    'http://172.16.0.1/private',
    'http://169.254.169.254/metadata',
    'http://[::1]/ipv6-localhost',
    'http://internal.local/api',
  ]
  for (const url of ssrfTargets) {
    const result = validateUrl(url)
    assert.equal(result.valid, false, `Should block SSRF target: ${url}`)
    if (!result.valid) {
      assert.ok(result.error.includes('Private') || result.error.includes('localhost'))
    }
  }
})

test('validateUrl accepts valid public URLs', () => {
  const validUrls = [
    'https://github.com/user/repo',
    'https://devpost.com/software/myproject',
    'http://example.com/portfolio',
    'https://linkedin.com/in/someuser',
    'https://x.com/somehandle',
    'https://instagram.com/someuser/',
  ]
  for (const url of validUrls) {
    const result = validateUrl(url)
    assert.equal(result.valid, true, `Should accept valid URL: ${url}`)
    if (result.valid) {
      assert.ok(result.url.startsWith('http'))
    }
  }
})

test('detectPlatform identifies social platforms correctly', () => {
  assert.equal(detectPlatform('https://linkedin.com/in/sonozaki'), 'linkedin')
  assert.equal(detectPlatform('https://www.linkedin.com/in/sonozaki'), 'linkedin')
  assert.equal(detectPlatform('https://x.com/ghtght_7'), 'x')
  assert.equal(detectPlatform('https://twitter.com/ghtght_7'), 'x')
  assert.equal(detectPlatform('https://instagram.com/ghtght_7/'), 'instagram')
  assert.equal(detectPlatform('https://www.instagram.com/ghtght_7'), 'instagram')
  assert.equal(detectPlatform('https://github.com/user/repo'), 'web')
  assert.equal(detectPlatform('https://example.com/portfolio'), 'web')
})

test('extractHandle extracts handles from social URLs', () => {
  assert.equal(extractHandle('https://linkedin.com/in/sonozaki', 'linkedin'), 'sonozaki')
  assert.equal(extractHandle('https://www.linkedin.com/in/john-doe', 'linkedin'), 'john-doe')
  assert.equal(extractHandle('https://x.com/ghtght_7', 'x'), 'ghtght_7')
  assert.equal(extractHandle('https://twitter.com/someuser', 'x'), 'someuser')
  assert.equal(extractHandle('https://instagram.com/ghtght_7/', 'instagram'), 'ghtght_7')
  assert.equal(extractHandle('https://instagram.com/someuser', 'instagram'), 'someuser')
})

test('extractHandle returns null for invalid paths', () => {
  assert.equal(extractHandle('https://x.com/home', 'x'), null)
  assert.equal(extractHandle('https://x.com/explore', 'x'), null)
  assert.equal(extractHandle('https://instagram.com/p/abc123', 'instagram'), null)
  assert.equal(extractHandle('https://instagram.com/reels', 'instagram'), null)
})

test('normalizeUrl adds https:// prefix when missing', () => {
  assert.equal(normalizeUrl('linkedin.com/in/user'), 'https://linkedin.com/in/user')
  assert.equal(normalizeUrl('x.com/handle'), 'https://x.com/handle')
  assert.equal(normalizeUrl('https://example.com'), 'https://example.com')
  assert.equal(normalizeUrl('http://example.com'), 'http://example.com')
})

test('isConfigured returns false when EXA_API_KEY is not set', () => {
  const original = process.env.EXA_API_KEY
  delete process.env.EXA_API_KEY
  assert.equal(isConfigured(), false)
  if (original) process.env.EXA_API_KEY = original
})

test('isConfigured returns true when EXA_API_KEY is set', () => {
  const original = process.env.EXA_API_KEY
  process.env.EXA_API_KEY = 'test-key'
  assert.equal(isConfigured(), true)
  if (original) process.env.EXA_API_KEY = original
  else delete process.env.EXA_API_KEY
})

test('fetchHighlights returns error when API key is not configured', async () => {
  const original = process.env.EXA_API_KEY
  delete process.env.EXA_API_KEY
  clearCache()

  const result = await fetchHighlights('https://github.com/test/repo')
  assert.equal(result.highlights, null)
  assert.ok(result.error?.includes('not configured'))

  if (original) process.env.EXA_API_KEY = original
})

test('fetchHighlights validates URL before making request', async () => {
  const original = process.env.EXA_API_KEY
  process.env.EXA_API_KEY = 'test-key'
  clearCache()

  const result = await fetchHighlights('http://localhost/admin')
  assert.equal(result.highlights, null)

  if (original) process.env.EXA_API_KEY = original
  else delete process.env.EXA_API_KEY
})

test('fetchMultipleHighlights accepts both single URL and array', async () => {
  const original = process.env.EXA_API_KEY
  process.env.EXA_API_KEY = 'test-key'
  clearCache()

  const mockResponse = {
    results: [
      {
        url: 'https://linkedin.com/in/testuser',
        title: 'Test User - Software Engineer',
        text: 'Software engineer with 5 years of experience building web applications.',
        highlights: ['Building scalable systems at a tech startup.'],
        summary: 'Software engineer passionate about web development.',
      },
    ],
  }

  const originalFetch = globalThis.fetch
  globalThis.fetch = mock.fn(async () => {
    return new Response(JSON.stringify(mockResponse), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch

  // Test with single url (backwards compatibility)
  const result1 = await fetchMultipleHighlights({ url: 'https://linkedin.com/in/testuser' })
  assert.ok(result1.highlights)

  clearCache()

  // Test with urls array
  const result2 = await fetchMultipleHighlights({ urls: ['https://linkedin.com/in/testuser'] })
  assert.ok(result2.highlights)

  globalThis.fetch = originalFetch
  if (original) process.env.EXA_API_KEY = original
  else delete process.env.EXA_API_KEY
})

test('fetchHighlights handles multiple URLs and merges results', async () => {
  const original = process.env.EXA_API_KEY
  process.env.EXA_API_KEY = 'test-key'
  clearCache()

  const mockResponse = {
    results: [
      {
        url: 'https://linkedin.com/in/testuser',
        title: 'Test User - Software Engineer',
        text: 'Software engineer with 5 years of experience.',
        highlights: ['Building scalable systems.'],
        summary: 'Software engineer passionate about web development.',
      },
      {
        url: 'https://github.com/testuser',
        title: 'testuser - GitHub',
        text: 'Open source contributor with many projects.',
        highlights: ['Created popular open source tools.'],
        summary: 'Active open source contributor.',
      },
    ],
  }

  const originalFetch = globalThis.fetch
  globalThis.fetch = mock.fn(async () => {
    return new Response(JSON.stringify(mockResponse), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch

  const urls = ['https://linkedin.com/in/testuser', 'https://github.com/testuser']
  const result = await fetchHighlights(urls)
  
  assert.ok(result.highlights)
  assert.ok(result.highlights.sources)
  assert.equal(result.highlights.sources.length, 2)
  assert.ok(result.highlights.facts.length > 0)
  
  const platforms = result.highlights.sources.map(s => s.platform)
  assert.ok(platforms.includes('linkedin'))
  assert.ok(platforms.includes('web'))

  globalThis.fetch = originalFetch
  if (original) process.env.EXA_API_KEY = original
  else delete process.env.EXA_API_KEY
})

test('fetchHighlights handles partial failures gracefully', async () => {
  const original = process.env.EXA_API_KEY
  process.env.EXA_API_KEY = 'test-key'
  clearCache()

  const mockContentsResponse = {
    results: [
      {
        url: 'https://linkedin.com/in/testuser',
        title: 'Test User - Software Engineer',
        text: 'Software engineer with 5 years of experience building web applications.',
        highlights: ['Building scalable systems at a tech startup.'],
        summary: 'Software engineer passionate about web development.',
      },
      {
        url: 'https://instagram.com/testuser/',
        title: '',
        text: '',
        highlights: [],
        summary: '',
      },
    ],
  }

  const originalFetch = globalThis.fetch
  let fetchCallCount = 0
  globalThis.fetch = mock.fn(async (url: string) => {
    fetchCallCount++
    if (url.includes('/search')) {
      return new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response(JSON.stringify(mockContentsResponse), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch

  const urls = ['https://linkedin.com/in/testuser', 'https://instagram.com/testuser/']
  const result = await fetchHighlights(urls)
  
  assert.ok(result.highlights, 'Should succeed with partial data')
  assert.ok(result.highlights.sources)
  
  const linkedinSource = result.highlights.sources.find(s => s.platform === 'linkedin')
  const instagramSource = result.highlights.sources.find(s => s.platform === 'instagram')
  
  assert.ok(linkedinSource?.matched, 'LinkedIn should be matched')
  assert.equal(instagramSource?.matched, false, 'Instagram should not be matched')

  globalThis.fetch = originalFetch
  if (original) process.env.EXA_API_KEY = original
  else delete process.env.EXA_API_KEY
})

test('fetchHighlights falls back to search for X/Twitter when contents fails', async () => {
  const original = process.env.EXA_API_KEY
  process.env.EXA_API_KEY = 'test-key'
  clearCache()

  const mockContentsResponse = {
    results: [
      {
        url: 'https://x.com/testuser',
        title: '',
        text: '',
        highlights: [],
        summary: '',
      },
    ],
  }

  const mockSearchResponse = {
    results: [
      {
        url: 'https://x.com/testuser',
        title: 'testuser on X',
        text: '@testuser Building AI tools and writing about technology. Based in San Francisco.',
        highlights: ['AI enthusiast building tools for developers.'],
      },
    ],
  }

  const originalFetch = globalThis.fetch
  let searchCalled = false
  globalThis.fetch = mock.fn(async (url: string) => {
    if (url.includes('/search')) {
      searchCalled = true
      return new Response(JSON.stringify(mockSearchResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    return new Response(JSON.stringify(mockContentsResponse), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch

  const result = await fetchHighlights(['https://x.com/testuser'])
  
  assert.ok(searchCalled, 'Should have called search API as fallback')
  assert.ok(result.highlights, 'Should return highlights from search fallback')
  assert.ok(result.highlights.sources)
  
  const xSource = result.highlights.sources.find(s => s.platform === 'x')
  assert.ok(xSource?.matched, 'X source should be matched via search fallback')

  globalThis.fetch = originalFetch
  if (original) process.env.EXA_API_KEY = original
  else delete process.env.EXA_API_KEY
})

test('fetchHighlights enforces maximum URL limit', async () => {
  const original = process.env.EXA_API_KEY
  process.env.EXA_API_KEY = 'test-key'
  clearCache()

  const tooManyUrls = [
    'https://example1.com',
    'https://example2.com',
    'https://example3.com',
    'https://example4.com',
    'https://example5.com',
  ]
  
  const result = await fetchHighlights(tooManyUrls)
  assert.equal(result.highlights, null)
  assert.ok(result.error?.includes('Maximum'))

  if (original) process.env.EXA_API_KEY = original
  else delete process.env.EXA_API_KEY
})

test('fetchHighlights caches successful responses', async () => {
  const original = process.env.EXA_API_KEY
  process.env.EXA_API_KEY = 'test-key'
  clearCache()

  const mockResponse = {
    results: [
      {
        url: 'https://linkedin.com/in/cached-user-' + Date.now(),
        title: 'Cached User',
        text: 'This response should be cached.',
        highlights: ['Cached highlight.'],
        summary: 'Cached summary.',
      },
    ],
  }

  const originalFetch = globalThis.fetch
  let fetchCallCount = 0
  globalThis.fetch = mock.fn(async () => {
    fetchCallCount++
    return new Response(JSON.stringify(mockResponse), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch

  const url = mockResponse.results[0].url
  const result1 = await fetchHighlights(url)
  assert.ok(result1.highlights)
  assert.equal(fetchCallCount, 1)

  const result2 = await fetchHighlights(url)
  assert.ok(result2.highlights)
  assert.equal(fetchCallCount, 1, 'Should use cached result')

  globalThis.fetch = originalFetch
  if (original) process.env.EXA_API_KEY = original
  else delete process.env.EXA_API_KEY
})

test('fetchHighlights handles API errors gracefully', async () => {
  const original = process.env.EXA_API_KEY
  process.env.EXA_API_KEY = 'test-key'
  clearCache()

  const originalFetch = globalThis.fetch
  globalThis.fetch = mock.fn(async () => {
    return new Response('Rate limited', { status: 429 })
  }) as typeof fetch

  const result = await fetchHighlights('https://linkedin.com/in/rate-limited-' + Date.now())
  assert.equal(result.highlights, null)

  globalThis.fetch = originalFetch
  if (original) process.env.EXA_API_KEY = original
  else delete process.env.EXA_API_KEY
})

test('clearCache clears the cache', () => {
  clearCache()
  assert.equal(getCacheSize(), 0)
})
