import { ConvexError, v } from 'convex/values'
import { internal } from './_generated/api'
import { internalMutation, mutation, query } from './_generated/server'
import { signingText } from '../shared/pulse'

const channelPattern = /^[a-f0-9]{48}$/
const encoder = new TextEncoder()
const minute = 60_000

// The authenticated Node room issues an unguessable channel per event. A
// subscription can signal a refresh but never grants access to a profile.
export const watch = query({
  args: { channel: v.string() },
  handler: async (ctx, { channel }) => {
    if (!channelPattern.test(channel)) return null
    const state = await ctx.db
      .query('pulses')
      .withIndex('channel', (q) => q.eq('channel', channel))
      .unique()
    if (!state || state.closed) return null
    return { revision: state.revision, lanterns: state.lanterns }
  },
})

export const publish = mutation({
  args: {
    channel: v.string(),
    revision: v.number(),
    at: v.number(),
    lanterns: v.number(),
    closed: v.boolean(),
    signature: v.string(),
  },
  handler: async (ctx, { signature, ...p }) => {
    const key = process.env.PULSE_SIGNING_KEY
    if (
      !key ||
      !/^[a-f0-9]{64}$/.test(key) ||
      !/^[a-f0-9]{64}$/.test(signature) ||
      !channelPattern.test(p.channel) ||
      !Number.isSafeInteger(p.revision) ||
      p.revision < 1 ||
      !Number.isSafeInteger(p.at) ||
      Math.abs(Date.now() - p.at) > minute ||
      !Number.isInteger(p.lanterns) ||
      p.lanterns < 0 ||
      p.lanterns > 19900
    )
      throw new ConvexError('Rejected room update.')
    const hmac = await crypto.subtle.importKey(
      'raw',
      encoder.encode(key),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['verify'],
    )
    const bytes = Uint8Array.from(signature.match(/../g)!, (b) => parseInt(b, 16))
    if (!(await crypto.subtle.verify('HMAC', hmac, bytes, encoder.encode(signingText(p)))))
      throw new ConvexError('Rejected room update.')

    const old = await ctx.db
      .query('pulses')
      .withIndex('channel', (q) => q.eq('channel', p.channel))
      .unique()
    if (old?.closed || (old && old.revision >= p.revision)) return false
    const id = old?._id ?? (await ctx.db.insert('pulses', p))
    if (old) await ctx.db.replace(id, p)
    // No idle cron. Retain a short tombstone on end to reject delayed retries.
    if (!old || p.closed)
      await ctx.scheduler.runAfter(p.closed ? 3 * minute : 9 * 60 * minute, internal.pulse.expire, {
        id,
      })
    return true
  },
})

export const expire = internalMutation({
  args: { id: v.id('pulses') },
  handler: async (ctx, { id }) => {
    if (await ctx.db.get(id)) await ctx.db.delete(id)
  },
})
