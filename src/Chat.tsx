import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { ChevronUp, WandSparkles } from 'lucide-react'
import { type Room } from '../shared/event'
import { api, errorText } from './api'
import Bot from './Bot'
import './chat.css'

type Message = { id: string; mine: boolean; bot: boolean; text: string }
type Direction = 'time' | 'activity' | 'help' | 'context'
type Thread = { messages: Message[]; selfie?: string; mySelfie?: string }

const EMPTY: Thread = { messages: [] }
const MAX = 360

function freshNonce() {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('')
}

function picture(value: unknown) {
  if (typeof value !== 'string') return
  const next = value.trim()
  return next.startsWith('data:image/jpeg;base64,') ? next : undefined
}

function isThread(body: unknown): body is Thread {
  if (!body || typeof body !== 'object') return false
  const record = body as Record<string, unknown>
  if (!Array.isArray(record.messages)) return false
  for (const item of record.messages) {
    if (!item || typeof item !== 'object') return false
    const message = item as Partial<Message>
    if (
      typeof message.id !== 'string' ||
      typeof message.mine !== 'boolean' ||
      typeof message.bot !== 'boolean' ||
      typeof message.text !== 'string'
    )
      return false
  }
  if (record.selfie != null && typeof record.selfie !== 'string') return false
  if (record.mySelfie != null && typeof record.mySelfie !== 'string') return false
  return true
}

function same(a: Thread, b: Thread) {
  if (a.selfie !== b.selfie || a.mySelfie !== b.mySelfie || a.messages.length !== b.messages.length)
    return false
  return a.messages.every((message, index) => {
    const other = b.messages[index]
    return message.id === other.id && message.mine === other.mine && message.text === other.text
  })
}

function loadError(error: unknown) {
  if (error instanceof SyntaxError) return 'Could not load this chat.'
  if (error instanceof DOMException) return errorText(new TypeError('network'))
  return errorText(error)
}

export default function Chat({ peer, close }: { peer: Room['others'][number]; close: () => void }) {
  const stream = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  const sending = useRef(false)
  const reading = useRef(false)
  const epoch = useRef(0)
  const held = useRef<{ text: string; nonce: string } | null>(null)
  const pin = useRef(true)
  const mounted = useRef(true)
  const reload = useRef<() => Promise<void>>(async () => {})
  const draftRef = useRef('')
  const [thread, setThread] = useState<Thread>(EMPTY)
  const [draft, setDraft] = useState('')
  const [guide, setGuide] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [faceOk, setFaceOk] = useState(true)
  const [ownOk, setOwnOk] = useState(true)
  const codeId = useId()
  const inputId = useId()
  draftRef.current = draft

  const text = draft.trim()
  const ready = text.length > 0 && text.length <= (guide ? 160 : MAX) && !busy
  const selfie = peer.meeting && faceOk ? thread.selfie : undefined

  useLayoutEffect(() => {
    const node = stream.current
    if (!node || !pin.current) return
    node.scrollTop = node.scrollHeight
  }, [thread.messages])

  useEffect(() => {
    setFaceOk(true)
  }, [thread.selfie])

  useEffect(() => {
    setOwnOk(true)
  }, [thread.mySelfie])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  useEffect(() => {
    const id = peer.id
    let run = true
    let tag = ''
    let timer = 0
    let wake: (() => void) | undefined
    setLoaded(false)
    setError('')
    setThread(EMPTY)

    const publish = (next: Thread) => {
      setLoaded(true)
      setThread((current) => (same(current, next) ? current : next))
      setError((current) => (current ? '' : current))
    }
    const wipe = (message: string) => {
      setLoaded(true)
      setThread((current) =>
        current.messages.length || current.selfie || current.mySelfie ? EMPTY : current,
      )
      setError(message)
    }

    async function load() {
      if (!run || sending.current || reading.current || document.visibilityState !== 'visible')
        return
      reading.current = true
      const mark = epoch.current
      try {
        const changed = await api<{ value: Thread; tag: string } | null>('chat/' + id, undefined, {
          tag,
        })
        if (!changed) return
        const body = changed.value
        if (!run || mark !== epoch.current || sending.current) return
        if (!isThread(body)) {
          wipe('Could not load this chat.')
          return
        }
        tag = changed.tag
        publish({
          messages: body.messages,
          selfie: picture(body.selfie),
          mySelfie: picture(body.mySelfie),
        })
      } catch (caught) {
        if (!run || mark !== epoch.current || sending.current) return
        tag = ''
        wipe(loadError(caught))
      } finally {
        reading.current = false
        if (run && !sending.current && mark !== epoch.current) void load()
      }
    }

    reload.current = load
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        wake = resolve
        timer = window.setTimeout(resolve, ms)
      })
    const loop = async () => {
      while (run) {
        await load()
        if (!run) return
        await wait(2000)
      }
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load()
    }
    document.addEventListener('visibilitychange', onVisible)
    void loop()

    return () => {
      run = false
      clearTimeout(timer)
      wake?.()
      document.removeEventListener('visibilitychange', onVisible)
      if (reload.current === load) reload.current = async () => {}
    }
  }, [peer.id])

  async function send(direction?: Direction) {
    const quick = !!direction && direction !== 'context'
    const outgoing = quick ? '' : draftRef.current.trim()
    if (
      (!quick && !outgoing) ||
      outgoing.length > (direction === 'context' ? 160 : MAX) ||
      sending.current
    )
      return
    sending.current = true
    setBusy(true)
    setError('')
    epoch.current += 1
    const fingerprint = JSON.stringify([direction, outgoing])
    const nonce = held.current?.text === fingerprint ? held.current.nonce : freshNonce()
    held.current = { text: fingerprint, nonce }
    let sent = false
    try {
      const result = await api<{ ok: true }>('chat', {
        target: peer.id,
        text: outgoing,
        direction,
        nonce,
      })
      if (!result || result.ok !== true) throw new Error('Try again.')
      held.current = null
      sent = true
      if (mounted.current && !quick && draftRef.current.trim() === outgoing) {
        setDraft('')
        setGuide(false)
      }
      pin.current = true
    } catch (caught) {
      if (mounted.current) setError(errorText(caught))
    } finally {
      sending.current = false
      if (mounted.current) setBusy(false)
    }
    if (sent && mounted.current) {
      pin.current = true
      await reload.current()
    }
  }

  return (
    <div
      className="chat"
      role="group"
      aria-label={'Chat with ' + peer.alias}
      aria-describedby={codeId}
    >
      <header className="chat-head">
        <div className="chat-face" aria-hidden="true">
          {selfie ? (
            <img
              src={selfie}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setFaceOk(false)}
            />
          ) : (
            <Bot kind={peer.kind} />
          )}
        </div>
        <div className="chat-id">
          <h2>{peer.alias}</h2>
          <p id={codeId} className="chat-meet">
            {peer.meeting ? (
              <strong>Connected · {peer.meeting}</strong>
            ) : (
              'Local bot chat · just you two'
            )}
          </p>
        </div>
        <button
          type="button"
          className="icon chat-close"
          aria-label="Minimize chat"
          onClick={close}
        >
          <ChevronUp />
        </button>
      </header>
      <div
        className="chat-stream"
        ref={stream}
        role="log"
        tabIndex={0}
        aria-label={'Messages with ' + peer.alias}
        onScroll={() => {
          const node = stream.current
          if (!node) return
          pin.current = node.scrollHeight - node.scrollTop - node.clientHeight < 48
        }}
      >
        {!loaded && !error && thread.messages.length === 0 && (
          <p className="chat-empty">Loading messages…</p>
        )}
        {loaded && !error && thread.messages.length === 0 && (
          <p className="chat-empty">No messages yet.</p>
        )}
        <ul className="chat-log">
          {thread.messages.map((message) => (
            <li key={message.id} className={message.mine ? 'mine' : undefined}>
              <span className="chat-who">
                {message.bot
                  ? message.mine
                    ? 'Your bot'
                    : peer.alias + '’s bot'
                  : message.mine
                    ? 'You'
                    : peer.alias}
              </span>
              <p>{message.text}</p>
            </li>
          ))}
        </ul>
      </div>
      <div className="chat-foot">
        {error ? <p role="alert">{error}</p> : null}
        <div className="nudges" role="group" aria-label="Steer your bot">
          <button
            className="chip"
            disabled={busy}
            type="button"
            onClick={() => void send('activity')}
          >
            Pitch a plan
          </button>
          <button className="chip" disabled={busy} type="button" onClick={() => void send('time')}>
            Ask when
          </button>
          <button
            className="chip"
            disabled={busy}
            type="button"
            aria-pressed={guide}
            onClick={() => {
              setGuide(!guide)
              box.current?.focus()
            }}
          >
            <WandSparkles size={14} /> Guide
          </button>
        </div>
        <small>
          {guide
            ? 'Your bot will quote this to ' + peer.alias + ' and ask a follow-up.'
            : 'Steer your bot above, or take over by typing.'}
        </small>
        <form
          className="chat-form"
          onSubmit={(event) => {
            event.preventDefault()
            void send(guide ? 'context' : undefined)
          }}
        >
          {thread.mySelfie && ownOk ? (
            <img
              className="chat-me"
              src={thread.mySelfie}
              alt="Your photo"
              referrerPolicy="no-referrer"
              onError={() => setOwnOk(false)}
            />
          ) : null}
          <label className="chat-sr" htmlFor={inputId}>
            Message to {peer.alias}
          </label>
          <textarea
            id={inputId}
            ref={box}
            rows={1}
            maxLength={guide ? 160 : MAX}
            value={draft}
            placeholder={guide ? 'Add context to share' : 'Type as yourself'}
            autoComplete="off"
            enterKeyHint="send"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
              event.preventDefault()
              void send(guide ? 'context' : undefined)
            }}
          />
          <button type="submit" className="chat-send" disabled={!ready}>
            {busy ? 'Sending' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  )
}
