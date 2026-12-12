import { useEffect, useState } from 'react'
import BotLaunch from './BotLaunch'
import { parseIntro } from './botLink'
import { ShieldCheck, ArrowRight } from 'lucide-react'
import { api, errorText } from './api'
import Bot from './Bot'
import Selfie from './Selfie'

type Ticket = { code: string; until: number }
export function Connect({
  botUrl,
  refresh,
  selfie,
  onSelfie,
}: {
  botUrl: string
  refresh: () => Promise<void>
  selfie: string
  onSelfie?: (value: string) => void
}) {
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [busy, setBusy] = useState(false)
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState('')
  const [paste, setPaste] = useState('')
  const prompt =
    'Draft my Chiang Mai hackathon intro using only interests I shared. No personal details. Show me just this JSON with short answers under 100 characters: {"offer":"a skill","ask":"what I need","spark":"a fun question"}. After I approve, open ' +
    botUrl +
    ' in your browser and submit the answers with one-time code ' +
    ticket?.code +
    '. If you cannot submit, I will paste your JSON myself.'
  useEffect(() => {
    if (!ticket) return
    const id = setTimeout(() => setExpired(true), Math.max(0, ticket.until - Date.now()))
    return () => clearTimeout(id)
  }, [ticket])
  async function request() {
    setBusy(true)
    try {
      const next = await api<Ticket>('pair', {})
      setTicket(next)
      setExpired(false)
      setError('')
      setPaste('')
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="sheet gate">
      <div className="lineup">
        {[5, 6, 4].map((kind) => (
          <Bot key={kind} kind={kind} />
        ))}
      </div>
      <div className="eyebrow">Chiang Mai · Afterparty</div>
      <h1>
        {!ticket ? 'Bring your Grok Bot' : expired ? 'Request expired' : 'Say hi to your bot'}
      </h1>
      {!ticket ? (
        <>
          <p>Your bot writes a short intro. You choose what to share.</p>
          <button type="button" className="primary" disabled={busy} onClick={request}>
            {busy ? 'Preparing…' : 'Connect Grok Bot'} <ArrowRight size={19} />
          </button>
          <p className="hint">
            <ShieldCheck size={18} /> One-time request. No passwords or account access.
          </p>
        </>
      ) : expired ? (
        <button className="primary" onClick={request} disabled={busy}>
          New request
        </button>
      ) : (
        <>
          {onSelfie && <Selfie value={selfie} onChange={onSelfie} />}
          <p>
            Tap <strong>Send</strong> in Grok Bot. Approve your intro, then return here.
          </p>
          <BotLaunch key={ticket.code} prompt={prompt} />
          {onSelfie && (
            <details>
              <summary>Paste bot reply instead</summary>
              <label>
                Reply from Grok Bot
                <textarea
                  value={paste}
                  rows={3}
                  maxLength={3000}
                  placeholder='{"offer":"…","ask":"…","spark":"…"}'
                  onChange={(e) => setPaste(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="soft"
                disabled={busy || !paste.trim()}
                onClick={async () => {
                  setBusy(true)
                  try {
                    const draft = parseIntro(paste)
                    await api('reply', { code: ticket.code, draft })
                    await refresh()
                  } catch (e) {
                    setError(
                      e instanceof SyntaxError
                        ? 'Ask Grok Bot for the JSON reply with offer, ask and spark.'
                        : errorText(e),
                    )
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                Review bot reply
              </button>
            </details>
          )}
          <button type="button" className="quiet" disabled={busy} onClick={request}>
            Restart pairing
          </button>
          <button type="button" className="quiet" onClick={refresh}>
            Check again
          </button>
          <p className="hint">Keep this tab open. Your bot has 10 minutes to reply.</p>
        </>
      )}
      {botUrl.startsWith('http:') && (
        <p className="local">
          Local preview · Only a browser on this network can reply. Cloud bots need the host’s
          public HTTPS link.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
    </main>
  )
}

export function BotReply() {
  const [msg, setMsg] = useState('')
  const [sent, setSent] = useState(false)
  return (
    <main className="sheet">
      <h1>Return a draft</h1>
      {sent ? (
        <p role="status">Draft delivered for review. No card has been published.</p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const { code, ...draft } = Object.fromEntries(new FormData(e.currentTarget))
            try {
              await api('reply', { code, draft })
              setSent(true)
            } catch (err) {
              setMsg(errorText(err))
            }
          }}
        >
          <p>Only submit the answers your owner approved. This form cannot publish a profile.</p>
          <label>
            One-time code
            <input name="code" required maxLength={16} autoComplete="off" />
          </label>
          <label>
            Offer
            <textarea name="offer" required minLength={3} maxLength={160} />
          </label>
          <label>
            Request
            <textarea name="ask" required minLength={3} maxLength={160} />
          </label>
          <label>
            Conversation starter
            <input name="spark" maxLength={120} />
          </label>
          {msg && <p role="alert">{msg}</p>}
          <button className="primary">Return draft</button>
        </form>
      )}
    </main>
  )
}
