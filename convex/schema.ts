import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

export default defineSchema({
  pulses: defineTable({
    channel: v.string(),
    revision: v.number(),
    at: v.number(),
    lanterns: v.number(),
    closed: v.boolean(),
  }).index('channel', ['channel']),
})
