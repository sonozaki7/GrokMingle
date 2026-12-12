import { z } from 'zod'
import { areas, event, type Area } from './event'

const detail = z.string().trim().min(3).max(160)
export const areaId = z.enum(Object.keys(areas) as [Area, ...Area[]])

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
const audience = z.enum(['private', 'mutual', 'members'])
const sharing = z
  .object({
    goal: audience,
    topics: audience,
    area: audience,
    offer: audience,
    ask: audience,
    spark: audience,
    time: audience,
    mode: audience,
    link: z.enum(['private', 'mutual']),
  })
  .strict()
export const draft = z
  .object({ offer: detail, ask: detail, spark: z.string().trim().max(120) })
  .strict()
export const profile = draft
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
    time: z.enum(event.times).or(z.literal('')),
    mode: z.enum(event.modes).or(z.literal('')),
    area: areaId.default('friends'),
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
    showName: z.boolean().default(false),
    sharing,
    route: z
      .array(areaId)
      .min(1)
      .max(Object.keys(areas).length)
      .refine((stops) => new Set(stops).size === stops.length)
      .optional(),
    roam: z.boolean().default(false),
    projectHighlights: projectHighlightsSchema.optional(),
    consent: z.literal(true),
  })
  .strict()
