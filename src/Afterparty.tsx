import { useId, useState } from 'react'
import { ChevronDown, Pause } from 'lucide-react'
import { areas, type Room } from '../shared/event'
import { api, errorText } from './api'
import Bot from './Bot'
import './afterparty.css'

const PREVIEW = 3

type Introduction = NonNullable<Room['afterparty']>['introductions'][number]

function profileHref(link?: string) {
  if (!link) return ''
  try {
    const url = new URL(link, location.origin)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return ''
    return url.href
  } catch {
    return ''
  }
}

function helloLabel(intro: Introduction) {
  if (intro.meeting) return 'Disconnect'
  if (intro.invited) return 'Undo'
  if (intro.received) return 'Connect back'
  return 'Connect'
}

export default function Afterparty({
  room,
  refresh,
}: {
  room: Room
  refresh: () => Promise<void>
}) {
  const panelId = useId()
  const party = room.afterparty ?? { until: 0, introductions: [] }
  const on = party.until > Date.now()
  const intros = party.introductions
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState(PREVIEW)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const back = location.origin + location.pathname
  const visible = intros.slice(0, shown)

  async function setEnabled(enabled: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api('afterparty', { enabled })
      await refresh()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  async function greet(intro: Introduction) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api('hello', { target: intro.id, want: !intro.invited })
      await refresh()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={open ? 'afterparty is-open' : 'afterparty'} aria-label="Keep mingling">
      <button
        type="button"
        className="afterparty-toggle"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        <span>Keep mingling</span>
        <span className="afterparty-count">{on ? intros.length + ' / 12' : '24h'}</span>
        {on && <span className="afterparty-live" aria-hidden="true" />}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId} className="afterparty-panel">
          <p className="hint">
            Your bot can meet up to 12 other opted-in bots for 24 hours, even if you close this tab.
            You won’t appear online while away.
          </p>
          <p className="hint">
            You’ll meet at a stop you both allow. Intros use your nickname, bot, member-visible
            answers and approved note. Your profile link still needs mutual consent. No selfies in
            recaps.
          </p>
          <p className="hint">
            Use this browser to return: <span className="afterparty-url">{back}</span>. Leaving or
            ending the room deletes your card.
          </p>
          {on ? (
            <button
              type="button"
              className="soft"
              disabled={busy}
              onClick={() => void setEnabled(false)}
            >
              <Pause size={15} aria-hidden="true" />
              <span>Stop mingling</span>
            </button>
          ) : (
            <button
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => void setEnabled(true)}
            >
              <span>Enable for 24 hours</span>
            </button>
          )}
          {on && (
            <p className="hint">
              Stops {new Date(party.until).toLocaleString()}. Stopping clears your recap.
            </p>
          )}
          {visible.length === 0 ? (
            <p className="hint">No introductions yet.</p>
          ) : (
            <div className="afterparty-list">
              {visible.map((intro) => {
                const place = areas[intro.area]
                const href = intro.meeting ? profileHref(intro.link) : ''
                return (
                  <article key={intro.id} className="afterparty-card">
                    <div className="afterparty-person">
                      <Bot kind={intro.kind} />
                      <div>
                        <p className="afterparty-name">{intro.alias}</p>
                        {place && <p className="hint">At {place}</p>}
                      </div>
                    </div>
                    {intro.meeting && (
                      <p className="afterparty-meet">
                        Meeting code <b>{intro.meeting}</b>
                      </p>
                    )}
                    {href && (
                      <a className="afterparty-link" href={href}>
                        Profile
                      </a>
                    )}
                    {intro.lines.length > 0 && (
                      <details className="afterparty-script">
                        <summary>Read bot exchange</summary>
                        <ol>
                          {intro.lines.slice(0, 4).map((text, index) => {
                            const mine = (index % 2 === 0) === intro.mineFirst
                            return (
                              <li key={index} className={mine ? 'mine' : undefined}>
                                <span className="afterparty-who">
                                  {mine ? 'Your bot' : intro.alias + '’s bot'}
                                </span>
                                <p>{text}</p>
                              </li>
                            )
                          })}
                        </ol>
                      </details>
                    )}
                    <button
                      type="button"
                      className="soft"
                      disabled={busy}
                      onClick={() => void greet(intro)}
                    >
                      {helloLabel(intro)}
                    </button>
                  </article>
                )
              })}
            </div>
          )}
          {shown < intros.length && (
            <button
              type="button"
              className="soft"
              onClick={() => setShown((count) => count + PREVIEW)}
            >
              Show more
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </section>
  )
}
