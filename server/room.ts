import { crossPaths, directed, missionSchema, type Companion } from './meet'
type Store = { load(): unknown; save(value: unknown): void; clear(): void }
const meetingCode = (a: string, b: string) =>
  [a, b]
    .sort()
    .map((id) => id.slice(0, 3))
    .join('-')
    .toUpperCase()
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import {
  suggestRoute,
  visibleCard,
  type Room,
  type Member,
  type Draft,
  type Capabilities,
} from '../shared/event'
import { isConfigured as isExaConfigured } from './exa'
import { isConfigured as isElevenLabsConfigured } from './elevenlabs'

import { Encounters } from './encounters'
import { selfie } from './avatar'
import { draft, profile, areaId } from '../shared/profile'

const id = () => randomBytes(16).toString('hex')
export const ownerKey = z.string().regex(/^[a-f0-9]{48}$/)

// Each owner approves the itinerary. Compute the current stop on the server,
// through a short app switch. No per-visitor timers or third-party calls.
export const dwellMs = 24_000
export const awayMs = 90_000
export const purgeMs = 600_000
const registration = profile.extend({
  autoChat: z.boolean().default(false),
  selfie: selfie.optional(),
})
type Resident = Companion & {
  card: Member
  until: number
  started: number
  seen: number
  autoChat: boolean
  selfie?: string
}

function locationOf({ card, started }: Resident, now: number): Member {
  if (!card.roam) return card
  const index = Math.floor(Math.max(0, now - started) / dwellMs) % card.route.length
  return { ...card, area: card.route[index] }
}

export class Party {
  constructor(private capacity = 200) {}
  joined(key: string) {
    return this.members.has(key)
  }
  private members = new Map<string, Resident>()
  private hellos = new Map<string, Set<string>>()
  private pending = new Map<string, { code: string; until: number; draft?: Draft }>()

  private encounters = new Encounters()

  private nextWalk = 0
  private dirty = false
  private forgetIntros(id: string) {
    for (const r of this.members.values()) {
      if (r.later)
        r.later.introductions = r.later.introductions.filter(
          (i) => i.peer !== id && r.card.id !== id,
        )
    }
    this.dirty = true
  }
  steerRequest(key: string, now = Date.now()) {
    const r = this.members.get(key)
    if (!r) return null
    return (r.request = { code: id(), until: now + 600000 })
  }
  steerReturn(code: unknown, value: unknown, now = Date.now()) {
    if (typeof code !== 'string' || code.length !== 32) return false
    const r = [...this.members.values()].find((r) => r.request?.code === code)
    if (!r?.request || r.request.draft || r.request.until <= now) return false
    const draft = missionSchema.safeParse(value)
    if (!draft.success) return false
    r.request.draft = draft.data
    return true
  }
  steer(key: string, value: unknown, now = Date.now()) {
    const r = this.members.get(key)
    if (!r) return false
    const draft = missionSchema.nullable().safeParse(value)
    if (!draft.success) return false
    r.request = undefined
    r.mission = draft.data ?? undefined
    // Guide the next encounter, not a conversation already in progress.
    if (r.mission && r.card.roam) {
      const to = suggestRoute(r.mission.goal, r.mission.topics).find((a) =>
        r.card.route.includes(a),
      )
      if (to) r.started = now - r.card.route.indexOf(to) * dwellMs
    }
    this.dirty = true
    return true
  }
  after(key: string, enabled: unknown, now = Date.now()) {
    const r = this.members.get(key)
    if (!r || typeof enabled !== 'boolean') return false
    if (enabled) {
      if (r.card.sharing.area === 'private') return false
      if (!r.later) {
        r.later = { until: now + 86400000, next: now + 12000, introductions: [] }
        r.until = r.later.until
      }
    } else if (r.later) {
      this.forgetIntros(r.card.id)
      r.later = undefined
      r.until = Math.min(r.until, now + 8 * 3600000)
    }
    this.dirty = true
    return true
  }
  laterUntil(key?: string) {
    if (key !== undefined) return this.members.get(key)?.later?.until ?? 0
    let end = 0
    for (const m of this.members.values()) end = Math.max(end, m.later?.until ?? 0)
    return end
  }
  private recap(r: Resident) {
    const later = r.later
    return {
      until: later?.until ?? 0,
      introductions: (later?.introductions ?? []).flatMap((i) => {
        const other = [...this.members.values()].find((m) => m.card.id === i.peer)
        if (!other?.later) return []
        const { id, alias, kind } = other.card
        const invited = !!this.hellos.get(r.card.id)?.has(id)
        const received = !!this.hellos.get(id)?.has(r.card.id)
        const meeting = invited && received ? meetingCode(r.card.id, id) : ''
        const link = meeting && other.card.sharing.link === 'mutual' ? other.card.link : ''
        return [
          {
            id,
            alias,
            kind,
            area: i.area,
            lines: i.lines,
            mineFirst: i.mineFirst,
            invited,
            received,
            meeting,
            ...(link ? { link } : {}),
          },
        ]
      }),
    }
  }
  // Only opt-ins survive a restart. Never save photos, live chats, presenter
  // cookies, QR credentials, draft codes, third-party summaries or private prose.
  save(store: Store) {
    if (!this.dirty) return
    const residents = [...this.members].filter(([, r]) => r.later)
    if (!residents.length) store.clear()
    else {
      const opted = new Set(residents.map(([, r]) => r.card.id))
      store.save(
        residents.map(([key, r]) => {
          const card = { ...r.card, projectHighlights: null }
          for (const field of ['spark', 'ask', 'offer', 'link'] as const)
            if (card.sharing[field] === 'private') card[field] = ''
          return {
            key,
            card,
            later: r.later,
            mission: r.mission,
            started: r.started,
            autoChat: r.autoChat,
            hellos: [...(this.hellos.get(card.id) ?? [])].filter((id) => opted.has(id)),
          }
        }),
      )
    }
    this.dirty = false
  }
  restore(store: Store, now = Date.now()) {
    const data = store.load()
    if (!Array.isArray(data)) return
    // Authenticated private snapshots, never submitted by a browser.
    for (const item of data) {
      const { key, card, later, mission, started, autoChat, hellos } = item
      this.members.set(key, {
        card,
        later,
        mission,
        started,
        autoChat,
        seen: now - awayMs,
        until: later.until,
      })
      this.hellos.set(card.id, new Set(hellos))
    }
    this.expire(now)
    this.save(store)
  }

  expire(now = Date.now()) {
    for (const [k, v] of this.members) {
      if (v.request && v.request.until <= now) v.request = undefined
      if (v.later && now - v.seen >= purgeMs) v.selfie = undefined
      if (v.until <= now || (!v.later && now - v.seen >= purgeMs)) this.leave(k)
      else if (now - v.seen >= awayMs) this.encounters.stop(v.card.id)
    }
    for (const [k, v] of this.pending) if (v.until <= now) this.pending.delete(k)
  }
  // Only the participant's own foreground phone is presence, never a projector.
  touch(key: string, now = Date.now()) {
    const r = this.members.get(key)
    if (!r) return
    if (r.until <= now || (!r.later && now - r.seen >= purgeMs)) return this.leave(key)
    if (now - r.seen >= awayMs) this.encounters.stop(r.card.id)
    r.seen = now
  }
  tick(now = Date.now()) {
    this.expire(now)
    const online = [...this.members.values()].filter((m) => m.autoChat && now - m.seen < awayMs)
    this.encounters.tick(
      online.map((r) => directed(locationOf(r, now), r.mission)),
      now,
    )
    if (now >= this.nextWalk) {
      this.nextWalk = now + 5000
      const walkers = [...this.members.values()].flatMap((r) =>
        r.later ? [{ card: directed(locationOf(r, now), r.mission), later: r.later }] : [],
      )
      if (
        crossPaths(
          walkers,
          now,
          (a, b) =>
            this.encounters.skipped(a, b) ||
            !!(this.hellos.get(a)?.has(b) && this.hellos.get(b)?.has(a)),
        )
      )
        this.dirty = true
    }
  }
  chat(key: string, target: string, now = Date.now()) {
    this.expire(now)
    const owner = this.members.get(key)
    if (!owner) return null
    const id = owner.card.id
    const messages = this.encounters.read(id, target)
    if (!messages) return null
    const mutual = this.hellos.get(id)?.has(target) && this.hellos.get(target)?.has(id)
    const peer = mutual ? [...this.members.values()].find((m) => m.card.id === target) : undefined
    return {
      messages,
      ...(peer?.selfie ? { selfie: peer.selfie } : {}),
      ...(owner.selfie ? { mySelfie: owner.selfie } : {}),
    }
  }
  send(key: string, body: unknown, now = Date.now()) {
    this.expire(now)
    const member = this.members.get(key)
    return !!member && this.encounters.send(member.card.id, body, now)
  }
  control(key: string, action: unknown, target: unknown) {
    const m = this.members.get(key)
    if (!m || m.card.sharing.area === 'private') return false
    if (action === 'next') {
      if (!target || this.encounters.peer(m.card.id) !== target) return false
      this.encounters.stop(m.card.id, true)
    } else if (action === 'pause' || action === 'resume') {
      this.dirty = true
      m.autoChat = action === 'resume'
      if (!m.autoChat) this.encounters.stop(m.card.id)
    } else return false
    return true
  }
  // Count an active mutual connection exactly once, and only when both
  // participants opted into the public map. Never send their IDs to Convex.
  lanterns(now = Date.now()) {
    const visible = new Set<string>()
    for (const { card, seen, until } of this.members.values()) {
      if (card.project && now < until && now - seen < awayMs) visible.add(card.id)
    }
    let count = 0
    for (const a of visible) {
      for (const b of this.hellos.get(a) ?? []) {
        if (a < b && visible.has(b) && this.hellos.get(b)?.has(a)) count++
      }
    }
    return count
  }
  snapshot(key: string, joinUrl: string, publicBotUrl: string, now = Date.now()): Room {
    this.expire(now)
    const resident = this.members.get(key)
    const me = resident ? locationOf(resident, now) : null
    const cards = [...this.members.values()]
      .filter((m) => now - m.seen < awayMs)
      .map((m) => locationOf(m, now))
    const capabilities: Capabilities = {
      exaConfigured: isExaConfigured(),
      elevenLabsConfigured: isElevenLabsConfigured(),
    }
    return {
      me,
      chatEnabled: true,
      ...(!key ? { chats: this.encounters.count, lanterns: this.lanterns(now) } : {}),
      ...(resident
        ? {
            autoChat: resident.autoChat,
            afterparty: this.recap(resident),
            mission: resident.mission,
            steering: resident.request
              ? { until: resident.request.until, draft: resident.request.draft }
              : undefined,
            hasSelfie: !!resident.selfie,
            encounter: this.encounters.peer(resident.card.id),
          }
        : {}),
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
              const received = !!this.hellos.get(c.id)?.has(me.id)
              const mutual = invited && received
              const meeting = mutual ? meetingCode(me.id, c.id) : ''
              return {
                id: c.id,
                ...visibleCard(c, !!mutual),
                invited,
                ...(received && !invited ? { received: true } : {}),
                meeting,
              }
            })
        : [],
    }
  }
  hello(key: string, target: string, want: boolean, now = Date.now()) {
    this.expire(now)
    const owner = this.members.get(key)
    const card = owner?.card
    const introduced = owner?.later?.introductions.some((i) => i.peer === target)
    if (
      !card ||
      target === card.id ||
      ![...this.members.values()].some(
        ({ card, seen }) => card.id === target && (introduced || now - seen < awayMs),
      )
    )
      return false
    const ids = this.hellos.get(card.id) ?? new Set<string>()
    if (want) ids.add(target)
    else {
      const connected = ids.has(target) && this.hellos.get(target)?.has(card.id)
      ids.delete(target)
      if (connected) {
        this.hellos.get(target)?.delete(card.id)
        if (this.encounters.peer(card.id) === target) this.encounters.stop(card.id, true)
      }
    }
    this.hellos.set(card.id, ids)
    this.dirty = true
    return true
  }
  join(key: string, body: unknown) {
    if (!this.members.has(key) && !this.check(key))
      return 'Connect your Grok Bot first. If your request expired, start a new one.'
    const result = registration.safeParse(body)
    if (!result.success)
      return 'Check your answers and sharing permission. Use a full https:// profile address or leave it blank.'
    const prior = this.members.get(key)
    if (!prior && this.members.size >= this.capacity) return 'Town is full right now.'
    const { consent: _, selfie, autoChat, ...data } = result.data
    if (autoChat && data.sharing.area === 'private')
      return 'Choose a shared area or turn off bot chats.'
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
    this.members.set(key, {
      card,
      started,
      until: Math.min(prior?.until ?? Infinity, now + 8 * 60 * 60 * 1000),
      seen: now,
      autoChat,
      selfie: selfie ?? prior?.selfie,
    })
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
    this.dirty = true
    member.card = { ...member.card, area: next.data, roam }
    member.started = Date.now() - index * dwellMs
    return true
  }
  private clearHellos(id: string) {
    this.forgetIntros(id)
    this.encounters.stop(id)
    this.hellos.delete(id)
    for (const ids of this.hellos.values()) ids.delete(id)
  }
  leave(key: string) {
    const member = this.members.get(key)
    if (member) {
      this.clearHellos(member.card.id)
      this.encounters.forget(member.card.id)
    }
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
