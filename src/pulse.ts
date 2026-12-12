import type { LiveRoom } from '../shared/pulse'

// Only an admitted phone or authenticated projector gets a channel. A live
// change never includes profile data: re-read through the same access checks.
export function watchPulse(link: LiveRoom | undefined, refresh: () => void) {
  if (!link) return
  let stopped = false
  let dispose: (() => void) | undefined
  let timer: number | undefined
  void Promise.all([import('convex/browser'), import('../convex/_generated/api')])
    .then(([{ ConvexClient }, { api }]) => {
      if (stopped) return
      const client = new ConvexClient(link.url, { logger: false, unsavedChangesWarning: false })
      const off = client.onUpdate(
        api.pulse.watch,
        { channel: link.channel },
        () => {
          if (stopped || document.hidden || timer !== undefined) return
          // Stagger the audience when a whole row scans together.
          timer = window.setTimeout(
            () => {
              timer = undefined
              if (!stopped && !document.hidden) refresh()
            },
            60 + Math.random() * 240,
          )
        },
        () => {
          /* The existing heartbeat still refreshes and renews admission. */
        },
      )
      dispose = () => {
        off()
        void client.close()
      }
    })
    .catch(() => {
      /* The room works even if the optional client cannot load. */
    })
  return () => {
    stopped = true
    window.clearTimeout(timer)
    dispose?.()
  }
}
