import { useEffect, useRef, useState } from 'react'
import { Search, UsersRound } from 'lucide-react'
import { areas, type Room } from '../shared/event'
import { Details } from './Join'
import './people.css'

const STEP = 4

function band(meeting: string, invited: boolean, received?: boolean) {
  return received ? 0 : meeting ? 1 : invited ? 2 : 3
}

export default function People({
  room,
  hello,
}: {
  room: Room
  hello: (target: string, want: boolean) => Promise<void>
}) {
  const [query, setQuery] = useState('')
  const [mutualOnly, setMutualOnly] = useState(false)
  const [shown, setShown] = useState(STEP)
  // Area is part of the first ranking, then frozen. Bots change area often;
  // topics and goal stay put, so a card under a finger does not jump.
  const placed = useRef(new Map<string, { area: number; seq: number }>())
  const seq = useRef(0)
  const reveal = useRef<string | null>(null)
  const me = room.me
  const needle = query.trim().toLowerCase()

  const ranked =
    me == null
      ? []
      : room.others
          .map((c) => {
            // Only this browser knows our preferences. Match only fields they shared.
            const topics = c.topics ?? []
            const common = topics.filter((topic) => me.topics.includes(topic))
            const here = c.area != null && c.area === me.area
            const sameGoal = c.goal != null && c.goal === me.goal
            const known = placed.current.get(c.id)
            const spot = known ?? { area: Number(here), seq: seq.current++ }
            if (!known) placed.current.set(c.id, spot)
            return {
              c,
              common,
              here,
              sameGoal,
              score: spot.area * 4 + common.length * 2 + Number(sameGoal),
              seq: spot.seq,
            }
          })
          .sort(
            (a, b) =>
              band(a.c.meeting, a.c.invited, a.c.received) -
                band(b.c.meeting, b.c.invited, b.c.received) ||
              b.score - a.score ||
              a.seq - b.seq,
          )

  const mutualCount = ranked.filter(({ c }) => c.meeting).length
  const filtered = ranked.filter(({ c }) => {
    if (mutualOnly && !c.meeting) return false
    if (!needle) return true
    if (c.alias.toLowerCase().includes(needle)) return true
    return (c.topics ?? []).some((topic) => topic.toLowerCase().includes(needle))
  })
  const visible = filtered.slice(0, shown)

  useEffect(() => {
    const id = reveal.current
    if (!id) return
    reveal.current = null
    document.getElementById('person-' + id)?.focus()
  }, [shown])

  if (!me) return null

  const visibleCount = visible.length
  let status = 'You’re first! New cards appear here as people join.'
  if (room.others.length > 0 && filtered.length === 0) {
    status = needle
      ? mutualOnly
        ? 'No mutual connections match that search.'
        : 'No nickname or shared topic matches.'
      : 'No mutual connections yet.'
  } else if (filtered.length > 0) {
    status = mutualOnly
      ? `Showing ${visibleCount} of ${filtered.length} mutual ${filtered.length === 1 ? 'connection' : 'connections'}.`
      : `Showing ${visibleCount} of ${filtered.length}.`
    if (!mutualOnly && !needle && mutualCount > 0)
      status += ` ${mutualCount} mutual ${mutualCount === 1 ? 'connection' : 'connections'}.`
  }

  return (
    <section className="people" aria-labelledby="people-heading">
      <h2 id="people-heading">People to meet</h2>
      <div className="people-find">
        <label htmlFor="people-search">
          <Search size={16} aria-hidden="true" />
          Search by nickname or shared topic
        </label>
        <input
          id="people-search"
          type="search"
          value={query}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(event) => {
            setQuery(event.target.value)
            setShown(STEP)
          }}
        />
      </div>
      <div className="row">
        <button
          type="button"
          className="chip"
          aria-pressed={mutualOnly}
          onClick={() => {
            setMutualOnly((on) => !on)
            setShown(STEP)
          }}
        >
          <UsersRound size={16} aria-hidden="true" />
          Mutual connections
        </button>
      </div>
      <p id="people-status" className="people-status" role="status">
        {status}
      </p>
      <div id="people-list" className="people-list">
        {visible.map(({ c, common, here, sameGoal }) => {
          const reason = [
            here ? 'Also in ' + areas[me.area] : '',
            common.length ? 'Both into ' + common.join(' + ') : '',
            sameGoal ? 'Same goal' : '',
          ]
            .filter(Boolean)
            .join(' · ')
          return (
            <section key={c.id} id={'person-' + c.id} tabIndex={-1}>
              {reason && <h3>{reason}</h3>}
              <Details card={c} />
              {room.chatEnabled && !c.meeting && (
                <p className="hint">
                  {c.received ? 'They want to connect. ' : ''}Both connect to share mutual details
                  and a chat selfie, if added.
                </p>
              )}
              {c.meeting && (
                <p className="match" role="status">
                  Connected! Find each other by the coffee table with the same lantern code:{' '}
                  <b>{c.meeting}</b>
                </p>
              )}
              <button type="button" className="soft" onClick={() => void hello(c.id, !c.invited)}>
                {!c.invited
                  ? room.chatEnabled
                    ? c.received
                      ? 'Connect back'
                      : 'Connect'
                    : 'Say hello'
                  : c.meeting
                    ? 'Disconnect'
                    : room.chatEnabled
                      ? 'Requested · Undo'
                      : 'Hello sent · Undo'}
              </button>
            </section>
          )
        })}
      </div>
      {shown < filtered.length && (
        <button
          type="button"
          className="soft people-more"
          onClick={() => {
            const incoming = filtered[shown]
            if (incoming) reveal.current = incoming.c.id
            setShown((count) => count + STEP)
          }}
        >
          Show more
        </button>
      )}
    </section>
  )
}
