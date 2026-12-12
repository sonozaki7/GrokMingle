import { z } from 'zod'
import { event, visibleCard, type Area, type Member } from '../shared/event'
import type { Mission } from '../shared/mission'
import { speak } from './dialogue'

export const missionSchema = z
  .object({
    goal: z.enum(event.goals),
    topics: z
      .array(z.enum(event.topics))
      .min(1)
      .max(3)
      .refine((v) => new Set(v).size === v.length),
    note: z
      .string()
      .trim()
      .max(160)
      .refine((s) => !/(?:https?:|www\.|@|\b(?:password|passcode|api[-_ ]?key)\b)/i.test(s))
      .default(''),
  })
  .strict()

export type Introduction = { peer: string; mineFirst: boolean; area: Area; lines: string[] }
export type Companion = {
  mission?: Mission
  request?: { code: string; until: number; draft?: Mission }
  later?: { until: number; next: number; introductions: Introduction[] }
}

// Reuse the exact same allowed fields as an in-person conversation.
// A new note is explicitly approved for introductions, not a private card field.
export function directed(card: Member, mission?: Mission): Member {
  if (!mission) return card
  return {
    ...card,
    goal: mission.goal,
    topics: mission.topics,
    ...(mission.note && {
      spark: mission.note,
      sharing: { ...card.sharing, spark: 'members' as const },
    }),
  }
}

type Walker = { card: Member; later: NonNullable<Companion['later']> }
function conversation(a: Member, b: Member) {
  const one = { id: a.id, card: visibleCard(a, false) },
    two = { id: b.id, card: visibleCard(b, false) }
  return [0, 1, 2, 3].map((t) => speak(t % 2 ? two : one, t % 2 ? one : two, a.area, t))
}

// An asynchronous intro can use a shared stop even if two walkers are one
// step apart forever. A stationary bot never agrees to a different stop.
function meetingStop(a: Member, b: Member): Area | undefined {
  if (a.area === b.area) return a.area
  const left = a.roam ? a.route : [a.area]
  const right = b.roam ? b.route : [b.area]
  return left.find((stop) => right.includes(stop))
}

export function crossPaths(
  walkers: Walker[],
  now: number,
  blocked: (a: string, b: string) => boolean,
) {
  const due = walkers.filter((w) => w.later.next <= now && w.later.introductions.length < 12)
  let changed = false
  // Rotate the tie-break across rounds. Pairing from the top every time
  // strands the last few attendees in the same small group.
  due.sort((a, b) => a.later.introductions.length - b.later.introductions.length)
  const previews = due.map((w) => visibleCard(w.card, false))
  for (const [i, a] of due.entries()) {
    if (a.later.next > now) continue
    let best: Walker | undefined,
      area: Area | undefined,
      rank = -1
    const me = previews[i]
    const partner = (due.length + 2 * a.later.introductions.length + 1 - i) % due.length
    for (const [j, b] of due.entries()) {
      if (
        a === b ||
        b.later.next > now ||
        blocked(a.card.id, b.card.id) ||
        a.later.introductions.some((i) => i.peer === b.card.id)
      )
        continue
      const stop = meetingStop(a.card, b.card)
      if (!stop) continue
      const peer = previews[j]
      const score =
        Number(partner === j) * 0.25 +
        Number(!!me.goal && me.goal === peer.goal) +
        2 * (me.topics?.filter((t) => peer.topics?.includes(t)).length ?? 0)
      if (score > rank) {
        area = stop
        best = b
        rank = score
      }
    }
    if (!best || !area) continue
    const b = best
    const lines = conversation({ ...a.card, area }, { ...b.card, area })
    // Keep the same order for both readers.
    a.later.introductions.unshift({ peer: b.card.id, mineFirst: true, area, lines })
    b.later.introductions.unshift({ peer: a.card.id, mineFirst: false, area, lines })
    a.later.next = b.later.next = now + 120000
    changed = true
  }
  return changed
}
