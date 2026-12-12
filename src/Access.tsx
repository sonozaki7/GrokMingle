import { base, page, testing } from './paths'
import { useEffect, useState, type ReactNode } from 'react'
import { LockKeyhole, QrCode } from 'lucide-react'
import { api, errorText } from './api'
import Bot from './Bot'

export const hosted = !!document.querySelector('meta[name=mingle-hosted]')
type Status = { host: boolean; running: boolean }
const guest = page === '/join'
const script = new URLSearchParams(location.search).get('demo') === 'team' && page === '/'
let pass = guest ? location.hash.slice(1) : ''
if (hosted && pass) history.replaceState(null, '', base + '/join')

export function Access({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>()
  const [admitted, setAdmitted] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function check() {
    setError('')
    try {
      if (guest) {
        await api('admit', { pass })
        pass = ''
        setAdmitted(true)
      } else setStatus(await api<Status>('host'))
    } catch (e) {
      setError(errorText(e))
    }
  }
  useEffect(() => {
    if (hosted) void check()
  }, [])
  if (!hosted || admitted || (status?.host && (status.running || script))) return <>{children}</>
  return (
    <main className="sheet gate access">
      <div className="lineup" aria-hidden="true">
        <Bot kind={1} />
        <Bot kind={5} />
        <Bot kind={2} />
      </div>
      <h1>
        Grok<em>Mingle</em>
      </h1>
      {testing && <strong className="rehearsal-label">Test room · separate from live</strong>}
      {guest ? (
        <p>
          <QrCode size={17} /> {error ? 'Guest entry' : 'Checking your pass…'}
        </p>
      ) : status ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (busy) return
            setBusy(true)
            setError('')
            const form = e.currentTarget
            const password = new FormData(form).get('password')
            try {
              const next = await api<Status>(
                status.host ? 'host/start' : 'host/login',
                status.host ? {} : { password },
              )
              form.reset()
              setStatus(next)
            } catch (e) {
              setError(errorText(e))
            } finally {
              setBusy(false)
            }
          }}
        >
          {!status.host && (
            <label>
              Demo password
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
                maxLength={256}
              />
            </label>
          )}
          <button className="primary" disabled={busy}>
            {!status.host && <LockKeyhole size={16} />}
            {busy ? 'One moment…' : status.host ? 'Start demo' : 'Unlock presenter'}
          </button>
          {!status.host && <small>Guests · Scan the QR on the big screen.</small>}
        </form>
      ) : (
        !error && <p>Opening…</p>
      )}
      {error && <p role="alert">{error}</p>}
      {error && !status && (
        <button className="soft" onClick={check}>
          Retry
        </button>
      )}
    </main>
  )
}
