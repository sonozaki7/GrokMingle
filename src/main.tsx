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
  Users,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/nunito'
import './style.css'
import TownMap from './TownMap'
import People from './People'
import { Join, Details } from './Join'
import { BotReply, Connect } from './Connect'
import { DemoPlayer } from './Demo'
import { areas, event, type Area, type Room } from '../shared/event'
import { api, errorText, refreshRoom, watchRoom } from './api'

function Town({ room }: { room: Room }) {
  const [full, setFull] = useState(false)
  const [copied, setCopied] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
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
        {room.lanterns !== undefined && (
          <span role="status" className="lantern-total">
            <span aria-hidden="true">🏮</span> {room.lanterns} mutual{' '}
            {room.lanterns === 1 ? 'hello' : 'hellos'}
          </span>
        )}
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
          <p>Connect Grok Bot, pick a goal and meet people along the way.</p>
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
      {!demoOpen && (
        <button className="demo-trigger" onClick={() => setDemoOpen(true)}>
          <Users size={18} /> Watch bot chat demo
        </button>
      )}
      {demoOpen && <DemoPlayer onClose={() => setDemoOpen(false)} />}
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
        {me.route.length > 1 && (
          <>
            <div className="row">
              <button className="soft" disabled={moving} onClick={() => visit(me.area, !me.roam)}>
                {me.roam ? 'Stay here' : 'Resume route'}
              </button>
            </div>
            <details>
              <summary>Change stop</summary>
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
            </details>
          </>
        )}
      </div>
      {issue && <p role="alert">{issue}</p>}
      <details>
        <summary>Your card · {me.alias}</summary>
        <Details card={me} />
        <p>
          {me.project
            ? me.showName
              ? 'Your nickname, bot and location are public.'
              : 'Your bot and location are public without your nickname.'
            : 'Only you see your bot on this map.'}
        </p>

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
      <People room={room} hello={hello} />
    </main>
  )
}
function App() {
  const [room, setRoom] = useState<Room>()
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [notice, setNotice] = useState('')
  const seq = useRef(0)
  const tag = useRef('')
  const pending = useRef(false)
  const refresh = useCallback(async () => {
    const n = ++seq.current
    pending.current = true
    try {
      const update = await refreshRoom(tag.current)
      if (n === seq.current) {
        if (update) {
          tag.current = update.tag
          setRoom(update.room)
        }
        setError('')
      }
    } catch (err) {
      if (n === seq.current) setError(errorText(err))
    } finally {
      if (n === seq.current) pending.current = false
    }
  }, [])
  useEffect(() => {
    const stop = watchRoom(refresh)
    if (stop) return stop
    void refresh()
    const poll = () => {
      if (!document.hidden && !pending.current) void refresh()
    }
    const timer = setInterval(poll, 2800 + Math.random() * 400)
    document.addEventListener('visibilitychange', poll)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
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
      tag.current = ''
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
        <Directory
          editRefresh={refresh}
          room={room}
          edit={() => {
            window.scrollTo(0, 0)
            setEditing(true)
          }}
          leave={leave}
        />
      ) : (
        <Join room={room} finish={finish} />
      )}
    </>
  )
}
const root = createRoot(document.getElementById('root')!)
if (location.pathname === '/' && new URLSearchParams(location.search).get('demo') === 'team') {
  void import('./demo/TeamDemo').then(({ default: TeamDemo }) => root.render(<TeamDemo />))
} else {
  root.render(location.pathname === '/bot' ? <BotReply /> : <App />)
}
