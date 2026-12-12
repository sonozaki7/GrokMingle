import { speak } from './dialogue'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { visibleCard, type Member, type VisibleCard, type Area } from '../shared/event'

// A town agent sees exactly the member preview, never the original card or a selfie.
// Turns are rule-based; no model, tool call or external service has chat access.
const angles = ['help', 'activity', 'time', 'context'] as const
type Angle = (typeof angles)[number]
export const message = z
  .object({
    target: z.string().regex(/^[a-f0-9]{32}$/),
    text: z.string().trim().max(360).default(''),
    nonce: z.string().regex(/^[a-f0-9]{32}$/),
    direction: z.enum(angles).optional(),
  })
  .strict()
  .refine((m) =>
    m.direction === 'context' ? !!m.text && m.text.length <= 160 : m.direction ? !m.text : !!m.text,
  )

type Agent = { id: string; card: VisibleCard }
type Line = { id: string; from: string; bot: boolean; text: string }
type Encounter = {
  a: Agent
  b: Agent
  area: Area
  started: number
  lines: Line[]
  receipts: Map<string, number>
  next?: { speaker: Agent; turn: number; due: number; angle?: Angle }
}
const common = (a: VisibleCard, b: VisibleCard) => a.topics?.find((t) => b.topics?.includes(t))

function append(e: Encounter, from: string, text: string, bot: boolean) {
  e.lines.push({ id: randomBytes(8).toString('hex'), from, text, bot })
  if (e.lines.length > 40) e.lines.shift()
}
function advance(e: Encounter, now: number) {
  const n = e.next
  if (!n || n.due > now) return
  const other = e.a === n.speaker ? e.b : e.a
  append(e, n.speaker.id, speak(n.speaker, other, e.area, n.turn, n.angle), true)
  e.next =
    n.turn < (n.angle ? 1 : 3)
      ? { ...n, speaker: other, turn: n.turn + 1, due: now + 4700 }
      : undefined
}

// One conversation per bot. A shared record means both phones see the same turns
// even if a tab is backgrounded or requests arrive twice.
export class Encounters {
  private active = new Map<string, Encounter>()
  private passed = new Map<string, Set<string>>()
  private recent = new Map<string, number[]>()

  get count() {
    return this.active.size / 2
  }
  peer(id: string) {
    const e = this.active.get(id)
    return e && (e.a.id === id ? e.b.id : e.a.id)
  }
  skipped(id: string, target: string) {
    return !!this.passed.get(id)?.has(target)
  }
  stop(id: string, skip = false) {
    const other = this.peer(id)
    if (!other) return
    this.active.delete(id)
    this.active.delete(other)
    if (skip) {
      for (const [from, to] of [
        [id, other],
        [other, id],
      ]) {
        const list = this.passed.get(from) ?? new Set<string>()
        list.add(to)
        this.passed.set(from, list)
      }
    }
  }
  forget(id: string) {
    this.stop(id)
    this.passed.delete(id)
    this.recent.delete(id)
    for (const list of this.passed.values()) list.delete(id)
  }
  tick(cards: Member[], now: number) {
    // Rotate completed, hands-off introductions if another bot is waiting here.
    // Keep any conversation a person has joined or steered until they end it.
    const waiting = new Map<Area, Agent[]>()
    const idle = cards.filter((c) => !this.active.has(c.id))
    const locations = new Map(cards.map((c) => [c.id, c.area]))
    for (const c of idle) {
      for (const [id, e] of this.active) {
        if (e.a.id !== id || e.receipts.size || now - e.started < 55_000) continue
        if (
          [id, e.b.id].some((p) => locations.get(p) === c.area && !this.passed.get(c.id)?.has(p))
        ) {
          this.stop(id, true)
          break
        }
      }
    }
    for (const c of cards) {
      const current = this.active.get(c.id)
      if (current) {
        if (current.a.id === c.id) advance(current, now)
        continue
      }
      const line = waiting.get(c.area) ?? []
      line.push({ id: c.id, card: visibleCard(c, false) })
      waiting.set(c.area, line)
    }
    for (const [area, queue] of waiting) {
      while (queue.length > 1) {
        const a = queue.shift()!
        let best = -1,
          score = -1
        for (const [index, b] of queue.entries()) {
          if (this.passed.get(a.id)?.has(b.id)) continue
          const rank =
            Number(!!common(a.card, b.card)) * 2 +
            Number(!!a.card.goal && a.card.goal === b.card.goal)
          if (rank > score) {
            score = rank
            best = index
          }
          if (rank === 3) break
        }
        if (best < 0) continue
        const b = queue.splice(best, 1)[0]
        const e: Encounter = {
          a,
          b,
          area,
          started: now,
          lines: [],
          receipts: new Map(),
          next: { speaker: a, turn: 0, due: now },
        }
        this.active.set(a.id, e)
        this.active.set(b.id, e)
        advance(e, now)
      }
    }
  }
  read(id: string, target: string) {
    if (!target || this.peer(id) !== target) return null
    const e = this.active.get(id)!
    return e.lines.map(({ id: key, from, text, bot }) => ({
      id: key,
      mine: from === id,
      text,
      bot,
    }))
  }
  send(id: string, data: unknown, now: number) {
    const parsed = message.safeParse(data)
    if (!parsed.success || this.peer(id) !== parsed.data.target) return false
    const { nonce, text, direction } = parsed.data
    const e = this.active.get(id)!
    const key = id + nonce
    if (e.receipts.has(key)) return true
    const recent = (this.recent.get(id) ?? []).filter((t) => now - t < 10_000)
    if (recent.length >= 8) return false
    this.recent.set(id, [...recent, now])
    for (const [key, until] of e.receipts) if (until <= now) e.receipts.delete(key)
    e.receipts.set(key, now + 120000)
    // Speaking directly cancels queued replies; a nudge wakes both agents.
    if (direction === 'context') {
      const self = e.a.id === id ? e.a : e.b
      const other = e.a === self ? e.b : e.a
      const angle = /(when|later|time|tomorrow|morning|evening|break|after|\d[:.]\d)/i.test(text)
        ? 'time'
        : /help|need|advice|feedback|review/i.test(text)
          ? 'help'
          : 'activity'
      append(
        e,
        id,
        self.card.alias + ' adds: “' + text + '” ' + speak(self, other, e.area, 0, angle),
        true,
      )
      e.next = { speaker: other, turn: 1, angle, due: now + 4700 }
    } else if (direction) {
      e.next = { speaker: e.a.id === id ? e.a : e.b, turn: 0, angle: direction, due: now }
      advance(e, now)
    } else {
      e.next = undefined
      append(e, id, text, false)
    }
    return true
  }
}
