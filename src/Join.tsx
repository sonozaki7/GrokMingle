import { useState, useRef, type FormEvent } from 'react'
import { ArrowRight, Check, Dices, Eye, Link2, Sparkles, X, Mic, Loader2, Briefcase, AtSign, Camera, Globe } from 'lucide-react'
import { event, type Card, type Room, type ProjectHighlights, type ProfileSource } from '../shared/event'
import Bot from './Bot'
import { api, blank, errorText } from './api'

const LinkedInIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
  </svg>
)
const XIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
)
const InstagramIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
  </svg>
)

interface SocialLinks {
  linkedin: string
  x: string
  instagram: string
  website: string
}

export function Avatar({ kind }: { kind: number }) {
  return (
    <div className="avatar">
      <Bot kind={kind} />
    </div>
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
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className={`source-badge ${source.matched ? 'matched' : 'unavailable'}`}
      title={source.matched ? labels[source.platform] : `${labels[source.platform]} (unavailable)`}
    >
      {icons[source.platform]}
      <span>{labels[source.platform]}</span>
      {!source.matched && <span className="badge-status">·</span>}
    </a>
  )
}

function HighlightsPreview({
  highlights,
  onClear,
}: {
  highlights: ProjectHighlights
  onClear: () => void
}) {
  return (
    <div className="highlights-preview">
      <div className="highlights-header">
        <Sparkles size={16} />
        <span>Profile preview</span>
        <button type="button" className="icon" aria-label="Remove highlights" onClick={onClear}>
          <X size={16} />
        </button>
      </div>
      {highlights.title && <p className="highlights-title">{highlights.title}</p>}
      {highlights.facts.length > 0 && (
        <ul className="highlights-facts">
          {highlights.facts.map((fact, i) => (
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
          {highlights.sources.map((source, i) => (
            <SourceBadge key={i} source={source} />
          ))}
        </div>
      )}
    </div>
  )
}
export function Details({ card }: { card: Card }) {
  return (
    <article className="card">
      <div className="person">
        <Avatar kind={card.kind} />
        <div>
          <h2>{card.alias}</h2>
          <p>{card.goal}</p>
        </div>
      </div>
      <div className="tags">
        {card.topics.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      <p>
        <strong>I can help with</strong>
        {card.offer}
      </p>
      <p>
        <strong>I'd love help with</strong>
        {card.ask}
      </p>
      {card.spark && (
        <p>
          <strong>Ask me about</strong>
          {card.spark}
        </p>
      )}
      <p>
        <strong>Let's connect</strong>
        {card.mode} · {card.time}
      </p>
      {card.link && (
        <p>
          <strong>Profile</strong>
          <a href={card.link} target="_blank" rel="noopener noreferrer nofollow">
            {card.link}
          </a>
        </p>
      )}
    </article>
  )
}
function Choices({
  label,
  items,
  value,
  pick,
}: {
  label: string
  items: readonly string[]
  value: string[]
  pick: (item: string) => void
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="row">
        {items.map((item) => (
          <button
            key={item}
            className="chip"
            type="button"
            aria-pressed={value.includes(item)}
            onClick={() => pick(item)}
          >
            {value.includes(item) && <Check size={15} />}
            {item}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
export function Join({ room, finish }: { room: Room; finish: () => Promise<void> }) {
  const [form, setForm] = useState<Card>({ ...blank, ...(room.me ?? room.firstDraft) })
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [consent, setConsent] = useState(false)
  const [enriching, setEnriching] = useState(false)
  const [enrichError, setEnrichError] = useState('')
  const [recording, setRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [socialLinks, setSocialLinks] = useState<SocialLinks>({
    linkedin: '',
    x: '',
    instagram: '',
    website: form.link || '',
  })
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])

  function patch(fields: Partial<Card>) {
    setForm((prev) => ({ ...prev, ...fields }))
    setConsent(false)
    setError('')
  }

  function updateSocialLink(platform: keyof SocialLinks, value: string) {
    setSocialLinks((prev) => ({ ...prev, [platform]: value.trim() }))
    patch({ projectHighlights: null })
    setEnrichError('')
  }

  function getFilledUrls(): string[] {
    const urls: string[] = []
    if (socialLinks.linkedin) urls.push(normalizeProfileUrl(socialLinks.linkedin, 'linkedin'))
    if (socialLinks.x) urls.push(normalizeProfileUrl(socialLinks.x, 'x'))
    if (socialLinks.instagram) urls.push(normalizeProfileUrl(socialLinks.instagram, 'instagram'))
    if (socialLinks.website) urls.push(socialLinks.website)
    return urls.filter(Boolean)
  }

  function normalizeProfileUrl(input: string, platform: 'linkedin' | 'x' | 'instagram'): string {
    const trimmed = input.trim()
    if (!trimmed) return ''
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed
    if (trimmed.startsWith('@')) {
      const handle = trimmed.slice(1)
      if (platform === 'linkedin') return `https://linkedin.com/in/${handle}`
      if (platform === 'x') return `https://x.com/${handle}`
      if (platform === 'instagram') return `https://instagram.com/${handle}/`
    }
    if (platform === 'linkedin') return `https://linkedin.com/in/${trimmed}`
    if (platform === 'x') return `https://x.com/${trimmed}`
    if (platform === 'instagram') return `https://instagram.com/${trimmed}/`
    return trimmed
  }

  async function enrichWithExa() {
    const urls = getFilledUrls()
    if (urls.length === 0 || enriching) return
    setEnriching(true)
    setEnrichError('')
    try {
      const result = await api<{ highlights: ProjectHighlights | null; error: string | null }>(
        'exa/enrich',
        { urls }
      )
      if (result.error) {
        setEnrichError(result.error)
      } else if (result.highlights) {
        const primaryUrl = urls[0] || ''
        patch({ projectHighlights: result.highlights, link: primaryUrl })
      }
    } catch (err) {
      setEnrichError(errorText(err))
    } finally {
      setEnriching(false)
    }
  }

  async function startRecording() {
    if (recording) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' })
      audioChunksRef.current = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data)
      }

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop())
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' })
        await transcribeAudio(audioBlob)
      }

      mediaRecorderRef.current = mediaRecorder
      mediaRecorder.start()
      setRecording(true)
    } catch {
      setError('Could not access microphone. Check browser permissions.')
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop()
      setRecording(false)
    }
  }

  async function transcribeAudio(audioBlob: Blob) {
    setTranscribing(true)
    try {
      const response = await fetch('/api/stt', {
        method: 'POST',
        headers: { 'Content-Type': 'audio/webm', 'X-Participant': localStorage.getItem('mingle-session') || '' },
        body: audioBlob,
        signal: AbortSignal.timeout(60000),
      })
      const result = await response.json()
      if (result.text) {
        const lines = result.text.split(/[.!?]\s*/).filter((s: string) => s.trim())
        if (lines.length >= 2) {
          patch({ offer: lines[0].slice(0, 160), ask: lines[1].slice(0, 160) })
        } else if (lines.length === 1) {
          patch({ offer: lines[0].slice(0, 160) })
        }
      } else if (result.error) {
        setError(result.error)
      }
    } catch (err) {
      setError(errorText(err))
    } finally {
      setTranscribing(false)
    }
  }
  function move(to: number) {
    setStep(to)
    setError('')
    setConsent(false)
    requestAnimationFrame(() => document.querySelector('h1')?.focus())
  }
  async function next(e: FormEvent) {
    e.preventDefault()
    if (sending) return
    if (step === 0) {
      if (!form.alias.trim() || !form.goal)
        return setError('Add a nickname and choose what you’re looking for.')
      return move(1)
    }
    if (step === 1) {
      if (form.offer.trim().length < 3 || form.ask.trim().length < 3)
        return setError('Tell us a little more about what you can offer and need.')
      if (!form.topics.length || !form.mode || !form.time)
        return setError('Choose a topic, a time and how you prefer to meet.')
      if (form.link && !/^https:\/\//i.test(form.link))
        return setError('Use a public https:// link or leave it blank.')
      return move(2)
    }
    try {
      setSending(true)
      const data = Object.fromEntries(Object.keys(blank).map((key) => [key, form[key as keyof Card]]))
      await api('join', { ...data, consent })
      await finish()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSending(false)
    }
  }
  return (
    <main className="sheet">
      <div className="progress" aria-label={'Step ' + (step + 1) + ' of 3'}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={i <= step ? 'reached' : ''} />
        ))}
      </div>
      <div className="eyebrow">
        {['Your identity', 'Find your people', 'Sharing permissions'][step]} · {step + 1}/3
      </div>
      <h1 tabIndex={-1}>{['Meet the town', 'A little about you', 'Ready to mingle?'][step]}</h1>
      <form onSubmit={next}>
        {step === 0 && (
          <>
            <p>Choose a nickname and a Grok Bot icon to represent you in {event.place}.</p>
            <fieldset>
              <legend>Pick your Grok Bot icon</legend>
              <div className="avatars">
                {event.bots.map((name, kind) => (
                  <button
                    type="button"
                    key={kind}
                    aria-label={name}
                    aria-pressed={form.kind === kind}
                    onClick={() => patch({ kind })}
                  >
                    <Bot kind={kind} />
                  </button>
                ))}
              </div>
            </fieldset>
            <label>
              What should we call you?
              <span className="inline">
                <input
                  value={form.alias}
                  placeholder="Your nickname"
                  maxLength={24}
                  required
                  onChange={(e) => patch({ alias: e.target.value })}
                />
                <button
                  type="button"
                  className="dice"
                  aria-label="Suggest a random nickname"
                  onClick={() =>
                    patch({
                      alias:
                        'Happy ' +
                        ['Mango', 'Gecko', 'Cloud', 'Otter', 'Panda'][Math.floor(Math.random() * 5)] +
                        ' ' +
                        (10 + Math.floor(Math.random() * 90)),
                    })
                  }
                >
                  <Dices size={21} />
                </button>
              </span>
            </label>
            <Choices
              label={event.prompt}
              items={event.goals}
              value={[form.goal]}
              pick={(goal) => patch({ goal })}
            />
          </>
        )}
        {step === 1 && (
          <>
            <p>
              Be specific. Two short answers are enough to start a conversation. Leave out private
              details.
            </p>
            {!room.me && <p role="status">Draft received. Edit anything before sharing.</p>}
            {room.capabilities.elevenLabsConfigured && (
              <div className="voice-input">
                <button
                  type="button"
                  className={recording ? 'soft recording' : 'soft'}
                  disabled={transcribing}
                  onClick={recording ? stopRecording : startRecording}
                >
                  {transcribing ? (
                    <>
                      <Loader2 size={18} className="spin" /> Transcribing…
                    </>
                  ) : recording ? (
                    <>
                      <Mic size={18} /> Stop recording
                    </>
                  ) : (
                    <>
                      <Mic size={18} /> Speak your offer &amp; need
                    </>
                  )}
                </button>
                <p className="hint">Say what you can help with and what you need in one message.</p>
              </div>
            )}
            <label>
              What could you help someone do?
              <textarea
                required
                rows={2}
                maxLength={160}
                minLength={3}
                placeholder="I can test a prototype in Thai."
                value={form.offer}
                onChange={(e) => patch({ offer: e.target.value })}
              />
            </label>
            <label>
              What would you like help with?
              <textarea
                required
                rows={2}
                maxLength={160}
                minLength={3}
                placeholder="I need a designer to review my first screen."
                value={form.ask}
                onChange={(e) => patch({ ask: e.target.value })}
              />
            </label>
            <label>
              What's something your profile won't tell us? <small>Optional</small>
              <input
                maxLength={120}
                placeholder="I play volleyball on Sundays."
                value={form.spark}
                onChange={(e) => patch({ spark: e.target.value })}
              />
            </label>
            <Choices
              label="Choose up to three topics"
              items={event.topics}
              value={form.topics}
              pick={(t) => {
                if (form.topics.includes(t)) patch({ topics: form.topics.filter((x) => x !== t) })
                else if (form.topics.length < 3) patch({ topics: [...form.topics, t] })
                else setError('Choose up to three topics. Tap one again to remove it.')
              }}
            />
            <Choices
              label="When are you free?"
              items={event.times}
              value={[form.time]}
              pick={(time) => patch({ time })}
            />
            <Choices
              label="How do you prefer to connect?"
              items={event.modes}
              value={[form.mode]}
              pick={(mode) => patch({ mode })}
            />
            <fieldset className="social-links">
              <legend><Link2 size={16} /> Connect your profiles <small>Optional</small></legend>
              <label className="social-input">
                <span className="social-icon"><LinkedInIcon /></span>
                <input
                  type="text"
                  placeholder="linkedin.com/in/handle or @handle"
                  maxLength={150}
                  value={socialLinks.linkedin}
                  onChange={(e) => updateSocialLink('linkedin', e.target.value)}
                />
              </label>
              <label className="social-input">
                <span className="social-icon"><XIcon /></span>
                <input
                  type="text"
                  placeholder="x.com/handle or @handle"
                  maxLength={150}
                  value={socialLinks.x}
                  onChange={(e) => updateSocialLink('x', e.target.value)}
                />
              </label>
              <label className="social-input">
                <span className="social-icon"><InstagramIcon /></span>
                <input
                  type="text"
                  placeholder="instagram.com/handle or @handle"
                  maxLength={150}
                  value={socialLinks.instagram}
                  onChange={(e) => updateSocialLink('instagram', e.target.value)}
                />
              </label>
              <label className="social-input">
                <span className="social-icon"><Globe size={16} /></span>
                <input
                  type="url"
                  placeholder="https://… portfolio, GitHub, or any site"
                  maxLength={250}
                  value={socialLinks.website}
                  onChange={(e) => updateSocialLink('website', e.target.value)}
                />
              </label>
            </fieldset>
            {room.capabilities.exaConfigured && getFilledUrls().length > 0 && !form.projectHighlights && (
              <div className="enrich-row">
                <button
                  type="button"
                  className="soft"
                  disabled={enriching || getFilledUrls().length === 0}
                  onClick={enrichWithExa}
                >
                  {enriching ? (
                    <>
                      <Loader2 size={16} className="spin" /> Fetching profiles…
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} /> Preview profile highlights
                    </>
                  )}
                </button>
                {enrichError && <p className="hint" style={{ color: '#a33724' }}>{enrichError}</p>}
              </div>
            )}
            {form.projectHighlights && (
              <HighlightsPreview
                highlights={form.projectHighlights}
                onClear={() => patch({ projectHighlights: null })}
              />
            )}
            <p className="hint">
              {form.projectHighlights
                ? 'This preview will appear on your card for mutual connections.'
                : 'Links are shared only after you both say hello.'}
            </p>
          </>
        )}
        {step === 2 && (
          <>
            <p>Room members can read this card. Your links stay hidden until you both say hello.</p>
            <Details card={{ ...form, link: '' }} />
            {(socialLinks.linkedin || socialLinks.x || socialLinks.instagram || socialLinks.website) && (
              <p className="mutual-links">
                <strong>Mutual connections see:</strong>{' '}
                {[socialLinks.linkedin && 'LinkedIn', socialLinks.x && 'X', socialLinks.instagram && 'Instagram', socialLinks.website && 'Website']
                  .filter(Boolean)
                  .join(', ')}
              </p>
            )}
            {form.projectHighlights && (
              <>
                <p><strong>Profile highlights (visible to mutual connections):</strong></p>
                <HighlightsPreview
                  highlights={form.projectHighlights}
                  onClear={() => patch({ projectHighlights: null })}
                />
              </>
            )}
            {room.me && <p>Saving changes resets your hellos.</p>}
            <label className="check">
              <input
                type="checkbox"
                checked={form.project}
                onChange={(e) => patch({ project: e.target.checked })}
              />
              Show my nickname and bot on the public town screen (optional).
            </label>
            <label className="check">
              <input
                required
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Share my answers with members for up to 8 hours, and my link only with mutual connections.
              I can leave sooner.
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          {step > 0 && (
            <button type="button" disabled={sending} className="quiet" onClick={() => move(step - 1)}>
              Back
            </button>
          )}
          <button className="primary" disabled={sending}>
            {sending
              ? 'Saving…'
              : step === 2
                ? room.me
                  ? 'Save changes'
                  : 'Join town'
                : step === 1
                  ? 'Review card'
                  : 'Continue'}{' '}
            {step === 1 ? <Eye size={18} /> : <ArrowRight size={18} />}
          </button>
        </div>
        {room.me && (
          <button type="button" className="quiet" onClick={() => void finish()}>
            Cancel edits
          </button>
        )}
      </form>
    </main>
  )
}
