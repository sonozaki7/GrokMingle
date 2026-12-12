import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { visibleCard, type Room, type Member, type Draft, type Capabilities } from '../shared/event'
import { isConfigured as isExaConfigured } from './exa'
import { isConfigured as isElevenLabsConfigured } from './elevenlabs'

import { draft, profile, areaId } from '../shared/profile'

const id = () => randomBytes(16).toString('hex')
export const ownerKey = z.string().regex(/^[a-f0-9]{48}$/)

// Each owner approves the itinerary. Compute the current stop on the server,
// even if the phone is asleep. No per-visitor timers or background messages.
export const dwellMs = 24_000
type Resident = { card: Member; until: number; started: number }

function locationOf({ card, started }: Resident, now: number): Member {
  if (!card.roam) return card
  const index = Math.floor(Math.max(0, now - started) / dwellMs) % card.route.length
  return { ...card, area: card.route[index] }
}

export class Party {
  private members = new Map<string, Resident>()
  private hellos = new Map<string, Set<string>>()
  private pending = new Map<string, { code: string; until: number; draft?: Draft }>()

  expire(now = Date.now()) {
    for (const [k, v] of this.members) if (v.until <= now) this.leave(k)
    for (const [k, v] of this.pending) if (v.until <= now) this.pending.delete(k)
  }
  snapshot(key: string, joinUrl: string, publicBotUrl: string, now = Date.now()): Room {
    this.expire(now)
    const resident = this.members.get(key)
    const me = resident ? locationOf(resident, now) : null
    const cards = Array.from(this.members.values(), (m) => locationOf(m, now))
    const capabilities: Capabilities = {
      exaConfigured: isExaConfigured(),
      elevenLabsConfigured: isElevenLabsConfigured(),
    }
    return {
      me,
      total: cards.length,
      joinUrl,
      publicBotUrl,
      capabilities,
      visitors: cards
        .filter((c) => c.project)
        .map(({ mapId, alias, showName, kind, area }) => ({
          id: mapId,
          alias: showName ? alias : '',
          kind,
          area,
        })),
      paired: !!me || !!this.check(key),
      firstDraft: this.check(key),
      others: me
        ? cards
            .filter((c) => c.id !== me.id)
            .map((c) => {
              const invited = !!this.hellos.get(me.id)?.has(c.id)
              const mutual = invited && this.hellos.get(c.id)?.has(me.id)
              const meeting = mutual
                ? [me.id, c.id]
                    .sort()
                    .map((id) => id.slice(0, 3))
                    .join('-')
                    .toUpperCase()
                : ''
              return { id: c.id, ...visibleCard(c, !!mutual), invited, meeting }
            })
        : [],
    }
  }
  hello(key: string, target: string, want: boolean) {
    const card = this.members.get(key)?.card
    if (
      !card ||
      target === card.id ||
      ![...this.members.values()].some(({ card }) => card.id === target)
    )
      return false
    const ids = this.hellos.get(card.id) ?? new Set<string>()
    if (want) ids.add(target)
    else ids.delete(target)
    this.hellos.set(card.id, ids)
    return true
  }
  join(key: string, body: unknown) {
    if (!this.members.has(key) && !this.check(key))
      return 'Connect your Grok Bot first. If your request expired, start a new one.'
    const result = profile.safeParse(body)
    if (!result.success)
      return 'Check your answers and sharing permission. Use a full https:// profile address or leave it blank.'
    const prior = this.members.get(key)
    if (!prior && this.members.size >= 200) return 'Town is full right now.'
    const { consent: _, ...data } = result.data
    if (
      [...this.members.values()].some(
        ({ card }) =>
          card.id !== prior?.card.id && card.alias.toLowerCase() === data.alias.toLowerCase(),
      )
    )
      return 'That nickname is in use. Try a different one.'
    const route = data.route ?? [data.area]
    if (!route.includes(data.area)) return 'Choose a starting point on your route.'
    if (prior) this.clearHellos(prior.card.id)
    const roam = data.roam && route.length > 1
    // Keep public followers through a private edit, but never link an anonymous
    // marker to an earlier named one, even across an opt-out and re-entry.
    const showName = data.project && data.showName
    const samePin =
      prior &&
      prior.card.project === data.project &&
      prior.card.showName === showName &&
      (!showName || prior.card.alias === data.alias)
    const card: Member = {
      ...data,
      showName,
      route,
      roam,
      id: prior?.card.id ?? id(),
      mapId: samePin ? prior.card.mapId : id(),
      projectHighlights: data.projectHighlights ?? null,
    }
    const now = Date.now()
    const started = now - route.indexOf(card.area) * dwellMs
    this.members.set(key, { card, started, until: now + 8 * 60 * 60 * 1000 })
    this.pending.delete(key)
    return null
  }
  visit(key: string, area: unknown, roam: unknown = false) {
    const member = this.members.get(key)
    const next = areaId.safeParse(area)
    if (!member || !next.success || typeof roam !== 'boolean') return false
    const route = member.card.route
    const index = route.indexOf(next.data)
    if (index < 0 || (roam && route.length < 2)) return false
    member.card = { ...member.card, area: next.data, roam }
    member.started = Date.now() - index * dwellMs
    return true
  }
  private clearHellos(id: string) {
    this.hellos.delete(id)
    for (const ids of this.hellos.values()) ids.delete(id)
  }
  leave(key: string) {
    const member = this.members.get(key)
    if (member) this.clearHellos(member.card.id)
    this.members.delete(key)
    this.pending.delete(key)
  }
  pair(key: string) {
    if (this.pending.size >= 300 && !this.pending.has(key)) return null
    const request = { code: randomBytes(8).toString('hex'), until: Date.now() + 600000 }
    this.pending.set(key, request)
    return request
  }
  receive(code: string, body: unknown) {
    const request = [...this.pending.values()].find((v) => v.code === code)
    const parsed = draft.safeParse(body)
    if (!request || request.draft || !parsed.success || request.until <= Date.now()) return false
    request.draft = parsed.data
    request.until = Date.now() + 30 * 60 * 1000
    return true
  }
  check(key: string) {
    return this.pending.get(key)?.draft ?? null
  }
  cancel(key: string) {
    this.pending.delete(key)
  }
}
