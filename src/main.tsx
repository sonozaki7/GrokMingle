import { base, page, testing } from './paths'
import { Steer, GuideReturn } from './Steer'
import Afterparty from './Afterparty'
import { createRoot } from 'react-dom/client'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowRight,
  Copy,
  SlidersHorizontal,
  Maximize2,
  Minimize2,
  Sparkles,
  QrCode,
  Download,
  Users,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/nunito'
import './style.css'
import './projector.css'
import TownMap from './TownMap'
import People from './People'
import Encounter from './Encounter'
import { Access, hosted } from './Access'
import { Join, Details } from './Join'
import { BotReply, Connect } from './Connect'
import { DemoPlayer } from './Demo'
import { areas, type Area, type Room } from '../shared/event'
import { api, errorText, refreshRoom } from './api'
import { watchPulse } from './pulse'

function Brand() {
  return (
    <a className="logo" href={base + '/'}>
      <span>
        <Sparkles size={26} />
      </span>
      Grok<span>Mingle</span>
    </a>
  )
}

function Town({ room, refresh }: { room: Room; refresh: () => Promise<void> }) {
  const [localQR, setQr] = useState(true)
  const qr = hosted ? !!room.joinUrl : localQR
  const [issue, setIssue] = useState('')
  const [working, setWorking] = useState(false)
  async function manage(action: 'show' | 'hide' | 'stop' | 'lock') {
    if (working) return
    if (
      action === 'stop' &&
      !window.confirm(
        'End this demo? This deletes everyone’s cards, afterparty intros, chats, selfies and QR passes. To keep networking open, cancel and hide the QR instead.',
      )
    )
      return
    setWorking(true)
    setIssue('')
    try {
      await api('host/' + action, {})
      if (action === 'stop' || action === 'lock') location.replace(base + '/')
      else await refresh()
    } catch (e) {
      setIssue(errorText(e))
    } finally {
      setWorking(false)
    }
  }
  const [tools, setTools] = useState(false)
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
    <main className="projector" data-tools={tools} data-qr={qr}>
      <nav aria-label="Presenter">
        <Brand />
        {testing && <b className="rehearsal-label">Test room</b>}
        <div className="presenter-buttons">
          <button
            className="icon"
            aria-label="Map controls"
            aria-expanded={tools}
            title="Map controls"
            onClick={() => setTools(!tools)}
          >
            <SlidersHorizontal />
          </button>
          <button
            className="icon"
            aria-expanded={qr}
            aria-controls="join-code"
            aria-label={qr ? 'Hide QR code' : 'Show QR code'}
            title={qr ? 'Hide QR code' : 'Show QR code'}
            disabled={working}
            onClick={() => (hosted ? void manage(qr ? 'hide' : 'show') : setQr(!qr))}
          >
            <QrCode />
          </button>
        </div>
      </nav>
      {issue && (
        <p className="warning" role="alert">
          {issue}
        </p>
      )}
      {tools && (
        <div className="presenter-extras">
          {testing && (
            <a className="quiet" href="/test?demo=100" target="_blank" rel="noreferrer">
              100-bot preview
            </a>
          )}
          <a className="quiet" href={base + '/?demo=team'} target="_blank" rel="noreferrer">
            Team demo
          </a>
          {room.capabilities?.elevenLabsConfigured && (
            <button className="quiet" onClick={() => setDemoOpen(true)}>
              <Users size={18} /> Voice demo
            </button>
          )}
          {hosted && (
            <>
              <button className="quiet" disabled={working} onClick={() => void manage('lock')}>
                Lock screen
              </button>
              <button className="quiet" disabled={working} onClick={() => void manage('stop')}>
                End demo
              </button>
            </>
          )}
          {room.chats !== undefined && (
            <span role="status">
              {room.chats} bot {room.chats === 1 ? 'chat' : 'chats'}
            </span>
          )}
          {room.lanterns !== undefined && (
            <span role="status">
              🏮 {room.lanterns} mutual {room.lanterns === 1 ? 'hello' : 'hellos'}
            </span>
          )}
          {document.fullscreenEnabled && (
            <button
              className="icon"
              aria-label={full ? 'Exit fullscreen' : 'Fullscreen'}
              title="Fullscreen"
              onClick={() =>
                void (
                  full ? document.exitFullscreen() : document.documentElement.requestFullscreen()
                ).catch(() => {})
              }
            >
              {full ? <Minimize2 /> : <Maximize2 />}
            </button>
          )}
          {!hosted && (
            <button
              className="icon"
              aria-label="Copy join address"
              title="Copy join address"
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
          )}
          {copied && <small role="status">Copied</small>}
          {qr && !hosted && (
            <button
              className="icon"
              aria-label="Download QR code"
              title="Download QR code"
              onClick={download}
            >
              <Download />
            </button>
          )}
        </div>
      )}
      <div className="presentation">
        <TownMap room={room} />
        <aside id="join-code" hidden={!qr}>
          {qr && (
            <a href={room.joinUrl} aria-label="Join on this device">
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
              <span className="scan-caption">Scan to join</span>
            </a>
          )}
          {local && <small>Local preview only</small>}
        </aside>
      </div>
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
      <h1>{room.encounter ? 'Your bots crossed paths!' : 'Meet the town'}</h1>
      {testing && <strong className="rehearsal-label">Test room · separate from live</strong>}
      <Steer room={room} refresh={editRefresh} />
      <Afterparty room={room} refresh={editRefresh} />
      {room.chatEnabled && <Encounter room={room} refresh={editRefresh} hello={hello} />}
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
  const [selfie, setSelfie] = useState('')
  const wasPaired = useRef(false)
  useEffect(() => {
    if (!room) return
    if (!room.paired && wasPaired.current) {
      setSelfie('')
      setEditing(false)
      setNotice('Your session ended. Connect again to rejoin.')
    }
    if (room.me) setSelfie('')
    wasPaired.current = room.paired
  }, [room?.paired, room?.me?.id])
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
  const channel = room?.live?.channel
  const liveUrl = room?.live?.url
  useEffect(() => {
    if (!channel || !liveUrl) return
    return watchPulse({ channel, url: liveUrl }, () => {
      if (!pending.current) void refresh()
    })
  }, [channel, liveUrl, refresh])
  useEffect(() => {
    void refresh()
    const poll = () => {
      if (!document.hidden && !pending.current) void refresh()
    }
    const timer = setInterval(poll, 2800 + Math.random() * 400)
    document.addEventListener('visibilitychange', poll)
    window.addEventListener('online', poll)
    window.addEventListener('pageshow', poll)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', poll)
      window.removeEventListener('online', poll)
      window.removeEventListener('pageshow', poll)
    }
  }, [refresh])
  const join = page.startsWith('/join')
  const finish = async () => {
    await refresh()
    setEditing(false)
    window.scrollTo(0, 0)
  }
  async function leave() {
    try {
      await api('leave', {})
      if (hosted) {
        location.replace(base + '/join')
        return
      }
      wasPaired.current = false
      setSelfie('')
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
      {join && (
        <nav>
          {hosted ? (
            <span className="logo">
              <span>
                <Sparkles size={24} />
              </span>
              Grok<span>Mingle</span>
            </span>
          ) : (
            <Brand />
          )}
          {!hosted && (
            <a className="back" href={base + '/'}>
              View town <ArrowRight size={17} />
            </a>
          )}
        </nav>
      )}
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
        <Town room={room} refresh={refresh} />
      ) : !room.paired ? (
        <Connect
          botUrl={room.publicBotUrl}
          refresh={refresh}
          selfie={selfie}
          onSelfie={room.chatEnabled ? setSelfie : undefined}
        />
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
        <Join room={room} finish={finish} photo={selfie} />
      )}
    </>
  )
}
const root = createRoot(document.getElementById('root')!)
const scripted = page === '/' && new URLSearchParams(location.search).get('demo') === 'team'
const TeamDemo = lazy(() => import('./demo/TeamDemo'))
root.render(
  page === '/guide' ? (
    <GuideReturn />
  ) : page === '/bot' ? (
    <BotReply />
  ) : (
    <Access>
      {scripted ? (
        <Suspense fallback={<p role="status">Opening the demo…</p>}>
          <TeamDemo />
        </Suspense>
      ) : (
        <App />
      )}
    </Access>
  ),
)
