import { createRoot } from 'react-dom/client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowRight,
  Copy,
  MapPin,
  Maximize2,
  Minimize2,
  Radio,
  Sparkles,
  QrCode,
  Download,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/nunito'
import './style.css'
import TownMap from './TownMap'
import { Join, Details } from './Join'
import { BotReply, Connect } from './Connect'
import { areas, event, type Area, type Room } from '../shared/event'
import { api, errorText } from './api'

function Town({ room }: { room: Room }) {
  const [full, setFull] = useState(false)
  const [copied, setCopied] = useState(false)
  const code = useRef<HTMLDivElement>(null)
  const local = /^http:\/\/(localhost|127\.0\.0\.1):/.test(room.joinUrl)
  useEffect(() => {
    const update = () => setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', update)
    return () => document.removeEventListener('fullscreenchange', update)
  }, [])
  function download() {
    const svg = code.current?.querySelector('svg')
    if (!svg) return
    const file = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = 'chiang-mai-join.svg'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  return (
    <main className="town">
      <header className="intro">
        <div>
          <div className="eyebrow">
            <MapPin size={15} />
            {event.place} · Thailand
          </div>
          <h1>
            Welcome to <em>{event.town}</em>
          </h1>
        </div>
        {document.fullscreenEnabled && (
          <button
            className="outline"
            onClick={() =>
              void (
                full ? document.exitFullscreen() : document.documentElement.requestFullscreen()
              ).catch(() => {})
            }
          >
            {full ? <Minimize2 /> : <Maximize2 />} {full ? 'Exit fullscreen' : 'Fullscreen'}
          </button>
        )}
      </header>
      <div className="layout">
        <TownMap room={room} />
        <aside className="ticket">
          <div className="eyebrow">
            <QrCode size={17} /> Afterparty pass
          </div>
          <h2>Bring your bot</h2>
          <p>Connect Grok Bot, choose your stops and meet people along the way.</p>
          <div className="code" ref={code}>
            <QRCodeSVG
              title="Join the Chiang Mai room"
              size={512}
              marginSize={4}
              value={room.joinUrl}
              level="M"
              fgColor="#302723"
            />
          </div>
          <div className="address">
            <a href={room.joinUrl}>{room.joinUrl.replace(/^https?:\/\//, '')}</a>
            <button
              className="icon"
              aria-label="Copy join address"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(room.joinUrl)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                } catch {
                  window.prompt('Copy the join address', room.joinUrl)
                }
              }}
            >
              <Copy />
            </button>
            <button className="icon" aria-label="Download QR code" onClick={download}>
              <Download />
            </button>
          </div>
          {copied && <small role="status">Copied</small>}
          <div className="perforation" />
          <a className="primary" href="/join">
            {room.me ? 'Open my card' : 'Join on this device'}
            <ArrowRight size={19} />
          </a>
          <small>
            {local
              ? 'Local preview only · run npm run party for phones'
              : room.publicBotUrl.startsWith('https:')
                ? 'Review your card before sharing'
                : 'Use the same Wi-Fi as the host'}
          </small>
        </aside>
      </div>
    </main>
  )
}
function Directory({
  room,
  edit,
  leave,
  editRefresh,
}: {
  room: Room
  edit: () => void
  leave: () => void
  editRefresh: () => Promise<void>
}) {
  const [confirm, setConfirm] = useState(false)
  const [issue, setIssue] = useState('')
  const [moving, setMoving] = useState(false)
  async function visit(area: Area, roam = false) {
    setMoving(true)
    try {
      await api('visit', { area, roam })
      setIssue('')
      await editRefresh()
    } catch (e) {
      setIssue(errorText(e))
    } finally {
      setMoving(false)
    }
  }
  async function hello(target: string, want: boolean) {
    try {
      await api('hello', { target, want })
      setIssue('')
      await editRefresh()
    } catch (e) {
      setIssue(errorText(e))
    }
  }
  const me = room.me!
  const sorted = room.others
    .map((c) => {
      // Only the current person's browser can use their private preferences.
      // Never match on data that the other person has not shared with them.
      const common = (c.topics ?? []).filter((t) => me.topics.includes(t))
      const here = c.area === me.area
      const sameGoal = c.goal === me.goal
      const score = Number(here) * 4 + common.length * 2 + Number(sameGoal)
      return { c, common, here, sameGoal, score }
    })
    .sort((a, b) => Number(!!b.c.meeting) - Number(!!a.c.meeting) || b.score - a.score)
  return (
    <main className="sheet directory">
      <div className="eyebrow">
        <Sparkles size={16} /> You're in · {room.total} joined
      </div>
      <h1>Meet the town</h1>
      <TownMap room={room} personal />
      <div className="visit">
        <p aria-live="polite">
          <strong>
            {me.roam ? 'Exploring' : 'Staying in'} {areas[me.area]}
          </strong>
          {me.roam &&
            ' · Next: ' + areas[me.route[(me.route.indexOf(me.area) + 1) % me.route.length]]}
        </p>
        <p>
          {me.project
            ? me.showName
              ? 'Your nickname, bot and location are public.'
              : 'Your bot and location are public without your nickname.'
            : 'Only you see your bot on this map.'}
        </p>
        {me.route.length > 1 && (
          <>
            <div className="row">
              <button className="soft" disabled={moving} onClick={() => visit(me.area, !me.roam)}>
                {me.roam ? 'Stay here' : 'Resume route'}
              </button>
            </div>
            <fieldset>
              <legend>Stop at a different place</legend>
              <div className="row">
                {me.route
                  .filter((area) => area !== me.area)
                  .map((area) => (
                    <button
                      key={area}
                      className="chip"
                      disabled={moving}
                      onClick={() => visit(area)}
                    >
                      {areas[area]}
                    </button>
                  ))}
              </div>
            </fieldset>
          </>
        )}
      </div>
      {issue && <p role="alert">{issue}</p>}
      <details>
        <summary>Your card · {me.alias}</summary>
        <Details card={me} />
        <p>Route: {me.route.map((a) => areas[a]).join(' → ')}</p>
        <p>This is your private view. Edit your card to review who sees each answer.</p>
      </details>
      <div className="row">
        <button className="soft" onClick={edit}>
          Edit card
        </button>
        <button className="quiet" onClick={() => setConfirm(!confirm)}>
          {confirm ? 'Stay' : 'Leave town'}
        </button>
      </div>
      {confirm && (
        <button className="primary" onClick={leave}>
          Remove my card and leave
        </button>
      )}
      <h2>People to meet</h2>
      <p role="status">
        {sorted.length
          ? 'Mutual hellos come first, then nearby people and shared interests. Only you decide who to say hello to.'
          : 'You’re first! New cards appear here as people join.'}
      </p>
      {sorted.map(({ c, common, here, sameGoal }) => (
        <section key={c.id}>
          {(here || common.length > 0 || sameGoal) && (
            <h3>
              {[
                here ? 'Also in ' + areas[me.area] : '',
                common.length ? 'Both into ' + common.join(' + ') : '',
                sameGoal ? 'Same goal' : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </h3>
          )}
          <Details card={c} />
          {c.meeting && (
            <p className="match" role="status">
              You both said hello! Find each other by the coffee table with the same lantern code:{' '}
              <b>{c.meeting}</b>
            </p>
          )}
          <button className="soft" onClick={() => hello(c.id, !c.invited)}>
            {!c.invited ? 'Say hello' : c.meeting ? 'Disconnect' : 'Hello sent · Undo'}
          </button>
        </section>
      ))}
    </main>
  )
}
function App() {
  const [room, setRoom] = useState<Room>()
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const seq = useRef(0)
  const refresh = useCallback(async () => {
    const n = ++seq.current
    try {
      const data = await api<Room>(location.pathname.startsWith('/join') ? 'room' : 'square')
      if (n === seq.current) {
        setRoom(data)
        setError('')
      }
    } catch (err) {
      if (n === seq.current) setError(errorText(err))
    }
  }, [])
  useEffect(() => {
    void refresh()
    const timer = setInterval(() => {
      if (!document.hidden) void refresh()
    }, 3000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [refresh])
  const join = location.pathname.startsWith('/join')
  const finish = async () => {
    await refresh()
    setEditing(false)
    window.scrollTo(0, 0)
  }
  async function leave() {
    try {
      await api('leave', {})
      setNotice('Your card was removed.')
      setRoom(undefined)
      await finish()
    } catch (err) {
      setError(errorText(err))
    }
  }
  return (
    <>
      <nav>
        <a className="logo" href="/">
          <span>
            <Sparkles size={26} />
          </span>
          Grok<span>Mingle</span>
        </a>
        {join ? (
          <a className="back" href="/">
            View town <ArrowRight size={17} />
          </a>
        ) : (
          <span className="event">
            <Radio size={17} /> {event.name}
          </span>
        )}
      </nav>
      {error && (
        <div className="warning" role="alert">
          {error} <button onClick={refresh}>Retry</button>
        </div>
      )}
      {notice && !room?.me && (
        <p role="status" className="notice">
          {notice}
        </p>
      )}
      {!room ? (
        !error && (
          <p role="status" className="notice">
            Opening the square…
          </p>
        )
      ) : !join ? (
        <Town room={room} />
      ) : !room.paired ? (
        <Connect botUrl={room.publicBotUrl} refresh={refresh} />
      ) : room.me && !editing ? (
        <Directory editRefresh={refresh} room={room} edit={() => setEditing(true)} leave={leave} />
      ) : (
        <Join room={room} finish={finish} />
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  location.pathname === '/bot' ? <BotReply /> : <App />,
)
