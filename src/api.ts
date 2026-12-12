import { defaultSharing, type Card } from '../shared/event'

function key() {
  let value = localStorage.getItem('mingle-session')
  if (!value) {
    value = Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('')
    localStorage.setItem('mingle-session', value)
  }
  return value
}
export async function api<T = unknown>(route: string, data?: unknown): Promise<T> {
  const response = await fetch('/api/' + route, {
    method: data === undefined ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Participant': key() },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(10000),
  })
  const body = await response.json()
  if (!response.ok) throw new Error(body.error || 'Try again.')
  return body
}
export const errorText = (error: unknown) =>
  error instanceof Error && !(error instanceof TypeError)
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
}
