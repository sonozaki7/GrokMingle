// Only a random, short-lived room channel and aggregate counts go to Convex.
// Never pass a participant, a QR pass, the presenter session or a whole Room.
export type LiveRoom = { url: string; channel: string }
export type Pulse = {
  channel: string
  revision: number
  at: number
  lanterns: number
  closed: boolean
}

export function signingText(p: Pulse) {
  return JSON.stringify(['grokmingle:1', p.channel, p.revision, p.at, p.lanterns, p.closed])
}
