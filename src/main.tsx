import { createRoot } from 'react-dom/client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Copy,
  MapPin,
  Maximize2,
  Minimize2,
  Sun,
  UsersRound,
  Radio,
  Sparkles,
  QrCode,
  Download,
  X,
  Volume2,
  Loader2,
  ExternalLink,
  Globe,
} from 'lucide-react'
import type { ProfileSource } from '../shared/event'

const LinkedInIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
  </svg>
)
const XIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
)
const InstagramIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
  </svg>
)
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/nunito'
import './style.css'
import Bot from './Bot'
import Market from './Market'
import { Join, Details } from './Join'
import { BotReply, Connect } from './Connect'
import { event, type Room } from '../shared/event'
import { api, errorText } from './api'

const demo = ['Bean', 'Pip', 'Boba', 'Ziggy', 'Mochi', 'Rio'].map((alias, kind) => ({
  id: 'sample' + kind,
  alias,
  kind,
}))
const spots = [
  [36.5, 57],
  [50, 56],
  [63.5, 57],
  [30, 77],
  [47, 76],
  [67, 77],
]

function Town({ room }: { room: Room }) {
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState('')
  const [full, setFull] = useState(false)
  const [copied, setCopied] = useState(false)
  const code = useRef<HTMLDivElement>(null)
  const preview = room.total === 0
  const visitors = preview ? demo : room.visitors
  const pages = Math.max(1, Math.ceil(visitors.length / 6))
  const current = Math.min(page, pages - 1)
  const chosen = visitors.find((v) => v.id === selected)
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
        <section className="stage" aria-label="Chiang Mai market">
          <div className="map">
            <img
              src="/town/square.webp"
              alt="Pixel art Chiang Mai market with a red brick gate, cafés and a canal"
            />
            <span className="badge">
              <Sun size={16} /> {preview ? 'Preview · sample bots' : 'Market square'}
            </span>
            <Market />
            {visitors.slice(current * 6, current * 6 + 6).map(({ alias, id, kind }, i) => (
              <button
                type="button"
                className="resident"
                key={id}
                style={{ left: spots[i][0] + '%', top: spots[i][1] + '%' }}
                aria-label={alias}
                aria-pressed={selected === id}
                onClick={() => setSelected(selected === id ? '' : id)}
              >
                <Bot kind={kind} />
                <span>
                  {Array.from(alias).length > 9 ? Array.from(alias).slice(0, 8).join('') + '…' : alias}
                </span>
              </button>
            ))}
          </div>
          <p className="sr-only">
            {preview ? 'Sample bots' : 'Visible in town'}:{' '}
            {visitors.map((v) => v.alias).join(', ') || 'Nobody yet'}
          </p>
          <div className="strip">
            {chosen ? (
              <>
                <div>
                  <b>{chosen.alias}</b> · {event.bots[chosen.kind]} {preview ? 'sample' : ''} bot
                </div>
                <button className="icon" aria-label="Dismiss" onClick={() => setSelected('')}>
                  <X />
                </button>
              </>
            ) : (
              <>
                <div className="count">
                  <UsersRound size={20} />
                  {room.total} joined
                </div>
                {pages > 1 ? (
                  <div className="row">
                    <button
                      className="icon"
                      aria-label="Previous visitors"
                      disabled={!current}
                      onClick={() => setPage(current - 1)}
                    >
                      <ChevronLeft />
                    </button>
                    {current + 1}/{pages}
                    <button
                      className="icon"
                      aria-label="Next visitors"
                      disabled={current >= pages - 1}
                      onClick={() => setPage(current + 1)}
                    >
                      <ChevronRight />
                    </button>
                  </div>
                ) : (
                  <span>
                    {preview ? 'Be the first to join' : room.visitors.length + ' visible in the square'}
                  </span>
                )}
              </>
            )}
          </div>
        </section>
        <aside className="ticket">
          <div className="eyebrow">
            <QrCode size={17} /> Afterparty pass
          </div>
          <h2>Bring your bot</h2>
          <p>Scan to connect Grok Bot and meet other builders.</p>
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

function ListenButton({
  text,
  lang,
  disabled,
}: {
  text: string
  lang: 'en' | 'th'
  disabled?: boolean
}) {
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)

  async function handleListen() {
    if (playing && audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      setPlaying(false)
      return
    }
    setLoading(true)
    try {
      const key = localStorage.getItem('mingle-session') || ''
      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Participant': key },
        body: JSON.stringify({ text, lang }),
        signal: AbortSignal.timeout(30000),
      })
      if (!response.ok) throw new Error('TTS failed')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const audio = new Audio(url)
      audioRef.current = audio
      audio.onended = () => {
        setPlaying(false)
        URL.revokeObjectURL(url)
      }
      audio.onerror = () => {
        setPlaying(false)
        URL.revokeObjectURL(url)
      }
      await audio.play()
      setPlaying(true)
    } catch {
      setPlaying(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      type="button"
      className="soft listen-btn"
      disabled={disabled || loading}
      onClick={handleListen}
    >
      {loading ? <Loader2 size={16} className="spin" /> : <Volume2 size={16} />}
      {playing ? 'Stop' : `Listen (${lang.toUpperCase()})`}
    </button>
  )
}

function SourceBadge({ source }: { source: ProfileSource }) {
  const icons = {
    linkedin: <LinkedInIcon />,
    x: <XIcon />,
    instagram: <InstagramIcon />,
    web: <Globe size={14} />,
  }
  const labels = {
    linkedin: 'LinkedIn',
    x: 'X',
    instagram: 'Instagram',
    web: 'Website',
  }
  if (!source.matched) return null
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="source-badge matched"
      title={labels[source.platform]}
    >
      {icons[source.platform]}
      <span>{labels[source.platform]}</span>
    </a>
  )
}

function ProjectHighlightsCard({
  highlights,
}: {
  highlights: NonNullable<Room['me']>['projectHighlights']
}) {
  if (!highlights) return null
  return (
    <div className="project-highlights">
      <div className="highlights-header">
        <Sparkles size={14} />
        <span>About this person</span>
      </div>
      {highlights.title && <p className="highlights-title">{highlights.title}</p>}
      {highlights.facts.length > 0 && (
        <ul className="highlights-facts">
          {highlights.facts.slice(0, 3).map((fact, i) => (
            <li key={i}>{fact}</li>
          ))}
        </ul>
      )}
      {highlights.conversationStarter && (
        <p className="highlights-starter">
          <strong>Try asking:</strong> {highlights.conversationStarter}
        </p>
      )}
      {highlights.sources && highlights.sources.length > 0 && (
        <div className="highlights-sources">
          {highlights.sources.filter(s => s.matched).map((source, i) => (
            <SourceBadge key={i} source={source} />
          ))}
        </div>
      )}
    </div>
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
  const [listenLang, setListenLang] = useState<'en' | 'th'>('en')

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
    .map((c) => ({ c, common: c.topics.filter((t) => me.topics.includes(t)) }))
    .sort((a, b) => b.common.length - a.common.length)
  return (
    <main className="sheet">
      <div className="eyebrow">
        <Sparkles size={16} /> You're in · {room.total} joined
      </div>
      <h1>Meet the room</h1>
      <details>
        <summary>Your card · {me.alias}</summary>
        <Details card={me} />
        <p>
          {me.project ? 'Nickname and bot visible in town.' : 'Hidden from the public town screen.'}
        </p>
        {me.projectHighlights && <ProjectHighlightsCard highlights={me.projectHighlights} />}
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
      <p>
        {sorted.length
          ? 'Shared topics come first. Say hello privately. Only mutual hellos reveal profile links and a meeting code.'
          : "You're first! Keep this page open. New cards appear here as people join."}
      </p>
      {room.capabilities.elevenLabsConfigured && (
        <div className="lang-toggle">
          <span>Listen language:</span>
          <button
            type="button"
            className={listenLang === 'en' ? 'chip' : 'chip muted'}
            aria-pressed={listenLang === 'en'}
            onClick={() => setListenLang('en')}
          >
            EN
          </button>
          <button
            type="button"
            className={listenLang === 'th' ? 'chip' : 'chip muted'}
            aria-pressed={listenLang === 'th'}
            onClick={() => setListenLang('th')}
          >
            TH
          </button>
        </div>
      )}
      {issue && <p role="alert">{issue}</p>}
      {sorted.map(({ c, common }) => (
        <section key={c.id}>
          {common.length > 0 && <h3>Both into {common.join(' + ')}</h3>}
          <Details card={c} />
          {c.meeting && (
            <>
              <p className="match" role="status">
                You both said hello! Find each other by the coffee table with the same lantern code:{' '}
                <b>{c.meeting}</b>
              </p>
              {c.projectHighlights && <ProjectHighlightsCard highlights={c.projectHighlights} />}
              {room.capabilities.elevenLabsConfigured && (
                <div className="listen-row">
                  <ListenButton
                    text={`${c.alias} can help with: ${c.offer}. They need help with: ${c.ask}.${c.projectHighlights?.conversationStarter ? ` Try asking: ${c.projectHighlights.conversationStarter}` : ''}`}
                    lang={listenLang}
                  />
                </div>
              )}
            </>
          )}
          <button className="soft" onClick={() => hello(c.id, !c.invited)}>
            {!c.invited ? 'Say hello' : c.meeting ? 'Disconnect' : 'Hello sent · Undo'}
          </button>
        </section>
      ))}
      <a href="/">
        View the town <ArrowRight size={16} />
      </a>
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
