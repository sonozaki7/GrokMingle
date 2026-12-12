import { createHash, createHmac, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { ConvexHttpClient } from 'convex/browser'
import { api } from '../convex/_generated/api'
import { signingText, type Pulse, type LiveRoom } from '../shared/pulse'

type Publish = (p: Pulse) => Promise<unknown>

export function publisher(url: string, secret: string): Publish {
  if (
    !/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.convex\.cloud$/.test(url) ||
    !/^[a-f0-9]{64}$/.test(secret)
  )
    throw Error('Invalid Convex URL or pulse key')
  const key = createHash('sha256').update(secret).digest('hex')
  const client = new ConvexHttpClient(url, {
    logger: false,
    fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(3500) }),
  })
  return (p) => {
    const signature = createHmac('sha256', key).update(signingText(p)).digest('hex')
    return client.mutation(api.pulse.publish, { ...p, signature }, { skipQueue: true })
  }
}

// At most one pending snapshot, not a queue of 100 joins. Never await Convex
// in the admission, chat or projector paths. A failed update gets one retry.
export class LivePulse {
  readonly link: LiveRoom
  private revision = 0
  private timer?: ReturnType<typeof setTimeout>
  private pending?: Pulse
  private sending = false
  private closed = false
  private warned = false

  constructor(
    url: string,
    private readonly send: Publish,
  ) {
    this.link = { url, channel: randomBytes(24).toString('hex') }
  }

  change(lanterns: number, closed = false) {
    if (this.closed) return
    this.closed = closed
    this.pending = {
      channel: this.link.channel,
      revision: ++this.revision,
      at: Date.now(),
      lanterns,
      closed,
    }
    if (!this.sending && !this.timer) this.schedule(350)
  }

  private schedule(delay: number) {
    this.timer = setTimeout(() => {
      this.timer = undefined
      void this.flush()
    }, delay)
    this.timer.unref()
  }

  private async flush() {
    const frame = this.pending
    if (!frame) return
    this.pending = undefined
    this.sending = true
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await this.send(frame)
        if (this.warned) console.info('Convex live updates recovered.')
        this.warned = false
        break
      } catch {
        if (!this.warned) console.warn('Convex update unavailable. Room polling remains active.')
        this.warned = true
        if (attempt || this.pending) break
        await new Promise((resolve) => setTimeout(resolve, 750))
        if (this.pending) break
      }
    }
    this.sending = false
    if (this.pending) this.schedule(350)
  }
}

export function configureLive() {
  const url = process.env.GROKMINGLE_CONVEX_URL
  const file = process.env.GROKMINGLE_PULSE_KEY_FILE
  if (!file && !url) return
  try {
    if (!file || !url) throw Error()
    const send = publisher(url, readFileSync(file, 'utf8').trim())
    return () => new LivePulse(url, send)
  } catch {
    console.warn('Convex not configured; using room polling.')
    return
  }
}
