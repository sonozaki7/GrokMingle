import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { event, type Room, type Member, type Draft, type Capabilities } from '../shared/event'
import { isConfigured as isExaConfigured } from './exa'
import { isConfigured as isElevenLabsConfigured } from './elevenlabs'

const detail = z.string().trim().min(3).max(160)
const draft = z.object({ offer: detail, ask: detail, spark: z.string().trim().max(120) }).strict()
const profileSourceSchema = z.object({
  platform: z.enum(['linkedin', 'x', 'instagram', 'web']),
  url: z.string().max(500),
  matched: z.boolean(),
})

const projectHighlightsSchema = z
  .object({
    title: z.string().max(200),
    facts: z.array(z.string().max(300)).max(5),
    sourceUrl: z.string().max(500),
    sources: z.array(profileSourceSchema).max(4).optional(),
    conversationStarter: z.string().max(300),
    fetchedAt: z.number(),
  })
  .nullable()

const profile = draft
  .extend({
    alias: z.string().trim().min(1).max(24),
    kind: z
      .number()
      .int()
      .min(0)
      .max(event.bots.length - 1),
    goal: z.enum(event.goals),
    topics: z
      .array(z.enum(event.topics))
      .min(1)
      .max(3)
      .refine((t) => new Set(t).size === t.length),
    time: z.enum(event.times),
    mode: z.enum(event.modes),
    link: z.union([
      z.literal(''),
      z
        .string()
        .max(250)
        .url()
        .refine((value) => {
          const u = new URL(value)
          return u.protocol === 'https:' && !u.username && !u.password
        }),
    ]),
    project: z.boolean(),
    projectHighlights: projectHighlightsSchema.optional(),
    consent: z.literal(true),
  })
  .strict()
const id = () => randomBytes(16).toString('hex')
export const ownerKey = z.string().regex(/^[a-f0-9]{48}$/)

export class Party {
  private members = new Map<string, { card: Member; until: number }>()
  private hellos = new Map<string, Set<string>>()
  private pending = new Map<string, { code: string; until: number; draft?: Draft }>()

  expire(now = Date.now()) {
    for (const [k, v] of this.members) if (v.until <= now) this.leave(k)
    for (const [k, v] of this.pending) if (v.until <= now) this.pending.delete(k)
  }
  snapshot(key: string, joinUrl: string, publicBotUrl: string): Room {
    const me = this.members.get(key)?.card ?? null
    const cards = Array.from(this.members.values(), (m) => m.card)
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
      visitors: cards.filter((c) => c.project).map(({ id, alias, kind }) => ({ id, alias, kind })),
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
              return {
                ...c,
                link: mutual ? c.link : '',
                projectHighlights: mutual ? c.projectHighlights : null,
                invited,
                meeting,
              }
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
    if (prior) this.clearHellos(prior.card.id)
    const card: Member = {
      ...data,
      id: prior?.card.id ?? id(),
      projectHighlights: data.projectHighlights ?? null,
    }
    this.members.set(key, { card, until: Date.now() + 8 * 60 * 60 * 1000 })
    this.pending.delete(key)
    return null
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
