import { defaultSharing, type Card, type Room } from '../shared/event'

let memoryKey = ''
function key() {
  if (memoryKey) return memoryKey
  try {
    memoryKey = localStorage.getItem('mingle-session') ?? ''
  } catch {
    /* in-app browser with disabled storage */
  }
  if (!/^[a-f0-9]{48}$/.test(memoryKey)) {
    memoryKey = Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('')
    try {
      localStorage.setItem('mingle-session', memoryKey)
    } catch {
      /* still usable until this tab closes */
    }
  }
  return memoryKey
}
export async function api<T = unknown>(
  route: string,
  data?: unknown,
  conditional?: { tag: string },
): Promise<T> {
  const response = await fetch('/api/' + route, {
    method: data === undefined ? 'GET' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Participant': key(),
      ...(conditional?.tag ? { 'If-None-Match': conditional.tag } : {}),
    },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(10000),
  })
  if (conditional && response.status === 304) return null as T
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error('Town is reconnecting. Try again in a moment.')
  const body = await response.json()
  if (!response.ok) throw new Error(body.error || 'Try again.')
  return conditional ? ({ value: body, tag: response.headers.get('etag') || '' } as T) : body
}
// Event-driven builds can subscribe instead of polling the local HTTP room.
export function watchRoom(_refresh: () => Promise<void>): (() => void) | undefined {
  return undefined
}

// Conditional reads use only this tab's last response. Keep cards out of storage.
export async function refreshRoom(tag: string) {
  const route = location.pathname.startsWith('/join') ? 'room' : 'square'
  const response = await fetch('/api/' + route, {
    headers: { 'X-Participant': key(), ...(tag ? { 'If-None-Match': tag } : {}) },
    signal: AbortSignal.timeout(10000),
  })
  if (response.status === 304) return null
  if (
    [401, 403, 409].includes(response.status) &&
    document.querySelector('meta[name=mingle-hosted]')
  ) {
    location.replace(route === 'room' ? '/join' : '/')
    return null
  }
  if (!response.ok) throw new Error('Could not refresh the town. Try again.')
  return { room: (await response.json()) as Room, tag: response.headers.get('etag') || '' }
}

export const errorText = (error: unknown) =>
  error instanceof Error && !(error instanceof TypeError) && !(error instanceof DOMException)
    ? error.message
    : 'Connection lost. Check your Wi-Fi and try again.'
export const blank: Card = {
  alias: '',
  kind: 0,
  area: 'friends',
  goal: '',
  topics: [],
  time: '',
  mode: '',
  link: '',
  project: false,
  showName: false,
  sharing: defaultSharing,
  roam: true,
  route: [],
  offer: '',
  ask: '',
  spark: '',
  projectHighlights: null,
}
