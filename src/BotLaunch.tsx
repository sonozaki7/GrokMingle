import { useState, useRef } from 'react'
import { ArrowUpRight, Copy } from 'lucide-react'
import { botLaunchUrl } from './botLink'

// The web bridge is opened only on a person's tap. No member card, session
// or presenter credentials. The one-use code permits a draft, never a join.
export default function BotLaunch({ prompt }: { prompt: string }) {
  const [status, setStatus] = useState<'ready' | 'manual' | 'copied'>('ready')
  const manual = useRef<HTMLTextAreaElement>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt)
      setStatus('copied')
    } catch {
      setStatus('manual')
      requestAnimationFrame(() => {
        manual.current?.focus()
        manual.current?.select()
      })
    }
  }
  return (
    <div className="bot-launch">
      <a
        className="primary"
        href={botLaunchUrl(prompt)}
        target="_blank"
        rel="noopener noreferrer"
        referrerPolicy="no-referrer"
      >
        Open Grok Bot <ArrowUpRight size={18} aria-hidden="true" />
      </a>
      <button className="soft" type="button" onClick={copy}>
        <Copy size={16} aria-hidden="true" />
        Copy request
      </button>
      <p role="status" className="hint">
        {status === 'ready'
          ? 'No app or empty prompt? Copy the request and paste it into your bot’s chat.'
          : status === 'copied'
            ? 'Copied! Paste into your bot’s chat and send.'
            : 'Select and copy this request into your bot’s chat.'}
      </p>
      {status === 'manual' && (
        <textarea
          rows={4}
          ref={manual}
          aria-label="Request for Grok Bot"
          readOnly
          value={prompt}
          onFocus={(e) => e.target.select()}
        />
      )}
      <a className="quiet" href={botLaunchUrl(prompt, true)}>
        Try direct app link
      </a>
    </div>
  )
}
