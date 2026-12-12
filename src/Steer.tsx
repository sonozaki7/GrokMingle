import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { event, type Room } from '../shared/event'
import type { Mission } from '../shared/mission'
import { api, errorText } from './api'
import './afterparty.css'

function promptFor(url: string, code: string) {
  return (
    'Help guide my bot in GrokMingle. Ask me who I want to meet and why. Draft JSON like {"goal":"New friends","topics":["Design"],"note":"Looking for a design buddy."}. Choose one exact goal: ' +
    event.goals.join(' | ') +
    '. Choose 1–3 exact topics: ' +
    event.topics.join(' | ') +
    '. Note: maximum 160 characters, safe to share with members. No contacts, links or secrets. Only after my approval, visit ' +
    url +
    ' in your browser and submit code ' +
    code +
    ' and the JSON within 10 minutes. If that fails, show me the draft to enter myself. I apply it on my phone.'
  )
}

export function Steer({ room, refresh }: { room: Room; refresh: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [request, setRequest] = useState<{ code: string; until: number }>()
  const [form, setForm] = useState<Mission>(
    () =>
      room.mission ?? {
        goal: room.me!.goal,
        topics: room.me!.topics.slice(0, 3),
        note: '',
      },
  )
  const draft = room.steering?.draft
  const until = room.steering?.until
  const [loaded, setLoaded] = useState<number>()
  useEffect(() => {
    if (draft && until !== loaded) {
      setForm(draft)
      setLoaded(until)
      setOpen(true)
      setRequest(undefined)
    }
  }, [draft, until, loaded])
  async function submit(mode: 'apply' | 'request' | 'clear') {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (mode === 'request') {
        setRequest(await api<{ code: string; until: number }>('steer/request', {}))
      } else {
        await api('steer/' + mode, mode === 'apply' ? form : {})
        if (mode === 'clear')
          setForm({ goal: room.me!.goal, topics: room.me!.topics.slice(0, 3), note: '' })
        setRequest(undefined)
        setOpen(false)
      }
      await refresh()
    } catch (e) {
      setError(errorText(e))
      setOpen(true)
    } finally {
      setBusy(false)
    }
  }
  const prompt =
    request && request.until > Date.now()
      ? promptFor(room.publicBotUrl.replace(/bot$/, 'guide'), request.code)
      : ''
  return (
    <section className={open ? 'afterparty is-open' : 'afterparty'} aria-label="Guide my bot">
      <button
        type="button"
        className="afterparty-toggle"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        Guide my bot
        {room.mission && <span className="afterparty-count">Set</span>}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div className="afterparty-panel">
          {draft && <strong role="status">Draft ready · review before sharing</strong>}
          {prompt ? (
            <>
              <a
                className="primary"
                href={'grokbot://app/v1/prompt?text=' + encodeURIComponent(prompt)}
              >
                Open Grok Bot
              </a>
              <p className="hint">
                Send the prompt in the app, then return here to review. Or edit below.
              </p>
              <details>
                <summary>Copy the prompt instead</summary>
                <textarea
                  aria-label="Bot prompt"
                  readOnly
                  value={prompt}
                  onFocus={(e) => e.target.select()}
                />
              </details>
            </>
          ) : (
            <button className="soft" disabled={busy} onClick={() => void submit('request')}>
              Ask Grok Bot for a draft
            </button>
          )}
          <label>
            Find me
            <select value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })}>
              {event.goals.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <details>
            <summary>Interests · {form.topics.join(', ') || 'Pick up to 3'}</summary>
            <div className="row">
              {event.topics.map((t) => {
                const selected = form.topics.includes(t)
                return (
                  <button
                    type="button"
                    className="chip"
                    key={t}
                    aria-pressed={selected}
                    disabled={!selected && form.topics.length >= 3}
                    onClick={() =>
                      setForm({
                        ...form,
                        topics: selected ? form.topics.filter((v) => v !== t) : [...form.topics, t],
                      })
                    }
                  >
                    {t}
                  </button>
                )
              })}
            </div>
          </details>
          <label>
            Direction for my bot
            <textarea
              maxLength={160}
              placeholder="Find someone to hike with on Sunday"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
            />
          </label>
          <p className="hint">
            Your bot can share this note in new introductions. Your card, privacy settings and
            allowed stops stay the same.
          </p>
          <button
            className="primary"
            disabled={busy || !form.topics.length}
            onClick={() => void submit('apply')}
          >
            Apply direction
          </button>
          {(room.mission || room.steering) && (
            <button className="soft" disabled={busy} onClick={() => void submit('clear')}>
              Use my original card
            </button>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </section>
  )
}

export function GuideReturn() {
  const [code, setCode] = useState('')
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  return (
    <main className="sheet">
      <h1>{done ? 'Draft delivered' : 'Guide a bot'}</h1>
      {done ? (
        <p>Review and apply it on the phone that made the request.</p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (busy) return
            setBusy(true)
            setError('')
            try {
              await api('steer/return', { code: code.trim(), draft: JSON.parse(input) })
              setCode('')
              setInput('')
              setDone(true)
            } catch (e) {
              setError(e instanceof SyntaxError ? 'Paste the JSON object only.' : errorText(e))
            } finally {
              setBusy(false)
            }
          }}
        >
          <label>
            One-time code
            <input
              required
              autoComplete="off"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          <label>
            Approved JSON
            <textarea required value={input} onChange={(e) => setInput(e.target.value)} />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            Return draft
          </button>
        </form>
      )}
    </main>
  )
}
