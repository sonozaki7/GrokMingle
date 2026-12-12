import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { validateUrl, fetchHighlights, clearCache, isConfigured, getCacheSize } from '../server/exa'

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
  ]
  for (const url of validUrls) {
    const result = validateUrl(url)
    assert.equal(result.valid, true, `Should accept valid URL: ${url}`)
    if (result.valid) {
      assert.ok(result.url.startsWith('http'))
    }
  }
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
  assert.ok(result.error?.includes('Private') || result.error?.includes('localhost'))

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
        title: 'Test Project',
        highlights: ['Feature 1 is amazing and helps users do great things.'],
        summary: 'A project that does something useful.',
        text: 'Full text content here.',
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

  const url = 'https://github.com/test/unique-repo-' + Date.now()
  const result1 = await fetchHighlights(url)
  assert.ok(result1.highlights)
  assert.equal(result1.highlights.title, 'Test Project')
  assert.equal(fetchCallCount, 1)

  const result2 = await fetchHighlights(url)
  assert.ok(result2.highlights)
  assert.equal(fetchCallCount, 1)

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

  const result = await fetchHighlights('https://github.com/test/rate-limited-' + Date.now())
  assert.equal(result.highlights, null)
  assert.ok(result.error?.includes('Rate limit'))

  globalThis.fetch = originalFetch
  if (original) process.env.EXA_API_KEY = original
  else delete process.env.EXA_API_KEY
})

test('fetchHighlights handles empty results', async () => {
  const original = process.env.EXA_API_KEY
  process.env.EXA_API_KEY = 'test-key'
  clearCache()

  const originalFetch = globalThis.fetch
  globalThis.fetch = mock.fn(async () => {
    return new Response(JSON.stringify({ results: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }) as typeof fetch

  const result = await fetchHighlights('https://github.com/test/empty-' + Date.now())
  assert.equal(result.highlights, null)
  assert.ok(result.error?.includes('No content'))

  globalThis.fetch = originalFetch
  if (original) process.env.EXA_API_KEY = original
  else delete process.env.EXA_API_KEY
})

test('clearCache clears the cache', () => {
  clearCache()
  assert.equal(getCacheSize(), 0)
})
