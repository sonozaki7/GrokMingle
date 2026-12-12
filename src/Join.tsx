import { base } from './paths'
import { useState, useRef, type FormEvent } from 'react'
import {
  ArrowRight,
  Check,
  ChevronRight,
  Dices,
  EyeOff,
  HeartHandshake,
  Lightbulb,
  Link2,
  Loader2,
  MessageCircleHeart,
  Mic,
  Plane,
  Palette,
  Pencil,
  Rocket,
  Sparkles,
  Users,
  BriefcaseBusiness,
  LockKeyhole,
  MapPin,
  X,
  Globe,
} from 'lucide-react'
import {
  areas,
  defaultSharing,
  event,
  suggestRoute,
  visibleCard,
  type Area,
  type Audience,
  type Card,
  type Room,
  type Sharing,
  type VisibleCard,
  type ProjectHighlights,
  type ProfileSource,
} from '../shared/event'
import Bot from './Bot'
import Selfie from './Selfie'
import { hosted } from './Access'
import { api, blank, errorText } from './api'
import './sharing.css'

const areaIds = Object.keys(areas) as Area[]
const goalTiles = {
  'New friends': ['New friends', MessageCircleHeart],
  'A collaborator': ['Team up', Users],
  'A travel buddy': ['Travel buddy', Plane],
  'A hobby partner': ['Hobby pals', Palette],
  'Product feedback': ['Feedback', Lightbulb],
  'A mentor': ['Find a mentor', HeartHandshake],
  'A project to join': ['Join a project', Rocket],
  'A business connection': ['Business', BriefcaseBusiness],
} as const satisfies Record<(typeof event.goals)[number], [string, typeof Users]>
const art: Record<Area, string> = {
  friends: 'cafe',
  builders: 'campus',
  business: 'room',
  travel: 'taxi',
  hobbies: 'tea',
}
const shareLabels: Record<keyof Sharing, string> = {
  goal: 'Goal',
  topics: 'Topics',
  area: 'Area',
  offer: 'Offer',
  ask: 'Request',
  spark: 'Icebreaker',
  time: 'Availability',
  mode: 'Meetup style',
  link: 'Profile link',
}
type StopPlan = { route: Area[]; roam: boolean }
function planKey(goal: string, topics: string[]) {
  return goal + '\n' + [...topics].sort().join('\n')
}
function cleanRoute(next: Area[]) {
  return next.filter((id, index) => areaIds.includes(id) && next.indexOf(id) === index)
}
function filled(card: Card, field: keyof Sharing) {
  const value = card[field]
  return Array.isArray(value) ? value.length > 0 : value.trim().length > 0
}

const LinkedInIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
  </svg>
)
const XIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
)
const InstagramIcon = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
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

export function Details({ card }: { card: VisibleCard }) {
  const connect = [card.mode, card.time].filter(Boolean).join(' · ')
  return (
    <article className="card">
      <div className="person">
        <Avatar kind={card.kind} />
        <div>
          <h2>{card.alias}</h2>
          {card.area && <p>{areas[card.area]}</p>}
          {card.goal && <p>{card.goal}</p>}
        </div>
      </div>
      {card.topics && card.topics.length > 0 && (
        <div className="tags">
          {card.topics.map((topic) => (
            <span key={topic}>{topic}</span>
          ))}
        </div>
      )}
      {card.offer && (
        <p>
          <strong>I can help with</strong>
          {card.offer}
        </p>
      )}
      {card.ask && (
        <p>
          <strong>I'd love help with</strong>
          {card.ask}
        </p>
      )}
      {card.spark && (
        <p>
          <strong>Ask me about</strong>
          {card.spark}
        </p>
      )}
      {connect && (
        <p>
          <strong>Let's connect</strong>
          {connect}
        </p>
      )}
      {card.link && (
        <p>
          <strong>Profile</strong>
          <a href={card.link} target="_blank" rel="noopener noreferrer nofollow">
            {card.link}
          </a>
        </p>
      )}
      {card.projectHighlights && (
        <div className="card-highlights">
          <p className="highlights-title">{card.projectHighlights.title}</p>
          {card.projectHighlights.facts.length > 0 && (
            <ul>
              {card.projectHighlights.facts.slice(0, 3).map((fact, i) => (
                <li key={i}>{fact}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  )
}
export function Join({
  room,
  finish,
  photo = '',
}: {
  room: Room
  finish: () => Promise<void>
  photo?: string
}) {
  const [auto, setAuto] = useState(room.autoChat ?? true)
  const [selfie, setSelfie] = useState<string | undefined>(room.hasSelfie ? undefined : photo)
  const hasPhoto = selfie === undefined ? room.hasSelfie : !!selfie
  const [form, setForm] = useState<Card>(() => {
    const base = { ...blank, ...(room.me ?? room.firstDraft) }
    const at = Math.max(0, base.route.indexOf(base.area))
    const route = [...base.route.slice(at), ...base.route.slice(0, at)]
    return { ...base, route, sharing: { ...defaultSharing, ...base.sharing } }
  })
  const [plan, setPlan] = useState(() => {
    if (!room.me?.route.length) return { applied: '', plans: {} as Record<string, StopPlan> }
    const applied = planKey(room.me.goal, room.me.topics)
    return {
      applied,
      plans: {
        [applied]: { route: form.route, roam: form.roam },
      },
    }
  })
  const [editingIntro, setEditingIntro] = useState(false)
  const [sharingOpen, setSharingOpen] = useState(false)
  const [routingOpen, setRoutingOpen] = useState(false)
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

  function revise(change: (prev: Card) => Card) {
    setForm(change)
    setConsent(false)
    setError('')
  }
  function patch(fields: Partial<Card>) {
    revise((prev) => ({ ...prev, ...fields }))
  }
  function remember(route: Area[], roam: boolean) {
    setPlan((prev) =>
      prev.applied ? { ...prev, plans: { ...prev.plans, [prev.applied]: { route, roam } } } : prev,
    )
  }
  function setRoute(next: Area[]) {
    const route = cleanRoute(next)
    const area = route[0]
    if (!area) return
    const roam = route.length > 1 && form.roam
    revise((prev) => ({ ...prev, route, area, roam }))
    remember(route, roam)
  }
  function pickShare<K extends keyof Sharing>(field: K, audience: Sharing[K]) {
    revise((prev) => ({ ...prev, sharing: { ...prev.sharing, [field]: audience } }))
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
        { urls },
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
      const response = await fetch(base + '/api/stt', {
        method: 'POST',
        headers: {
          'Content-Type': 'audio/webm',
          'X-Participant': localStorage.getItem('mingle-session') || '',
        },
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
    setSharingOpen(false)
    setRoutingOpen(false)
    setError('')
    setConsent(false)
    window.scrollTo(0, 0)
    requestAnimationFrame(() => document.querySelector('h1')?.focus({ preventScroll: true }))
  }
  async function next(e: FormEvent) {
    e.preventDefault()
    if (sending) return
    if (step === 0) {
      if (!form.alias.trim()) return setError('Add a nickname or roll the dice.')
      if (form.offer.trim().length < 3 || form.ask.trim().length < 3) {
        setEditingIntro(true)
        return setError('Tell us a little more about what you can offer and need.')
      }
      if (form.link) {
        try {
          const link = new URL(form.link)
          if (link.protocol !== 'https:' || link.username || link.password) throw Error()
        } catch {
          return setError('Use a public https:// link without login details or leave it blank.')
        }
      }
      return move(1)
    }
    if (step === 1) {
      if (!form.goal || !form.topics.length)
        return setError('Pick a goal and at least one interest.')
      const sig = planKey(form.goal, form.topics)
      if (sig !== plan.applied) {
        const known = plan.plans[sig]
        const fresh = suggestRoute(form.goal, form.topics)
        const chosen = known?.route.length
          ? known
          : { route: fresh, roam: fresh.length > 1 && blank.roam }
        const area = chosen.route[0]
        if (area) {
          const roam = chosen.route.length > 1 && chosen.roam
          setForm((prev) => ({ ...prev, route: chosen.route, area, roam }))
          setPlan((prev) => ({
            applied: sig,
            plans: { ...prev.plans, [sig]: { route: chosen.route, roam } },
          }))
        }
      }
      return move(2)
    }
    const area = form.route[0]
    if (!area || new Set(form.route).size !== form.route.length)
      return setError('Keep at least one stop on your route.')
    const roam = form.roam && form.route.length > 1
    try {
      setSending(true)
      const data = Object.fromEntries(
        Object.keys(blank).map((key) => [key, form[key as keyof Card]]),
      )
      await api('join', {
        ...data,
        route: form.route,
        area,
        roam,
        showName: form.project && form.showName,
        ...(room.chatEnabled ? { autoChat: auto && form.sharing.area !== 'private', selfie } : {}),
        consent,
      })
      await finish()
    } catch (err) {
      if (errorText(err).includes('nickname')) {
        move(0)
        requestAnimationFrame(() => document.getElementById('nickname')?.focus())
      }
      setError(errorText(err))
    } finally {
      setSending(false)
    }
  }
  const preview: Card = {
    ...form,
    alias: form.alias.trim(),
    area: form.route[0] ?? form.area,
    roam: form.roam && form.route.length > 1,
  }
  const membersSee = visibleCard(preview, false)
  const shareKeys = Object.keys(shareLabels) as (keyof Sharing)[]
  const afterHello = shareKeys
    .filter(
      (field) =>
        filled(preview, field) &&
        preview.sharing[field] !== 'private' &&
        membersSee[field] === undefined,
    )
    .map((field) => shareLabels[field])
  if (hasPhoto) afterHello.push('Selfie')
  const staying = !preview.roam || form.route.length < 2
  const mapChoice = !form.project ? 'Off map' : form.showName ? 'Bot + name' : 'Bot only'
  return (
    <main className="sheet setup">
      <div className="progress" role="img" aria-label={'Step ' + (step + 1) + ' of 3'}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={i <= step ? 'reached' : ''} />
        ))}
      </div>
      <h1 tabIndex={-1}>{['Make it yours', 'Who should I find?', 'Ready to mingle?'][step]}</h1>
      <form onSubmit={next}>
        {step === 0 && (
          <>
            <div className="greeting" aria-hidden="true">
              <Sparkles size={21} />
              <Bot key={form.kind} kind={form.kind} />
              <img src="/town/cat.svg" alt="" />
              <Sparkles size={16} />
            </div>
            <div className="avatars" role="group" aria-label="Pick your Grok Bot">
              {event.bots.map((name, kind) => (
                <button
                  type="button"
                  key={kind}
                  aria-label={name}
                  aria-pressed={form.kind === kind}
                  onClick={() => patch({ kind })}
                >
                  <Bot kind={kind} />
                  {form.kind === kind && <Check size={14} />}
                </button>
              ))}
            </div>
            <div>
              <label htmlFor="nickname">Your nickname</label>
              <span className="inline">
                <input
                  id="nickname"
                  value={form.alias}
                  placeholder="Your nickname"
                  maxLength={24}
                  required
                  autoComplete="nickname"
                  onChange={(e) => patch({ alias: e.target.value })}
                />
                <button
                  type="button"
                  className="dice"
                  aria-label="Suggest a random nickname"
                  onClick={() => {
                    const choose = (items: string[]) =>
                      items[Math.floor(Math.random() * items.length)]
                    patch({
                      alias:
                        choose(['Happy', 'Cozy', 'Sunny', 'Lucky', 'Bouncy', 'Tiny']) +
                        ' ' +
                        choose(['Mango', 'Gecko', 'Cloud', 'Otter', 'Panda', 'Peach', 'Boba']) +
                        ' ' +
                        (10 + Math.floor(Math.random() * 90)),
                    })
                  }}
                >
                  <Dices size={21} />
                </button>
              </span>
            </div>
            {room.chatEnabled &&
              (selfie === undefined && room.hasSelfie ? (
                <button type="button" className="quiet" onClick={() => setSelfie('')}>
                  Remove my selfie
                </button>
              ) : (
                <Selfie value={selfie ?? ''} onChange={setSelfie} />
              ))}
            <div className="draft">
              <div className="split">
                <b>{room.me ? 'Your intro' : 'From your Grok Bot'}</b>
                <button
                  className="small-link"
                  type="button"
                  aria-expanded={editingIntro}
                  onClick={() => setEditingIntro(!editingIntro)}
                >
                  <Pencil size={14} /> {editingIntro ? 'Done' : 'Edit'}
                </button>
              </div>
              {!editingIntro ? (
                <>
                  <p>
                    <strong>Offer</strong> {form.offer}
                  </p>
                  <p>
                    <strong>Looking for</strong> {form.ask}
                  </p>
                  {form.spark && (
                    <p>
                      <strong>Icebreaker</strong> {form.spark}
                    </p>
                  )}
                </>
              ) : (
                <div className="edit-intro">
                  {room.capabilities?.elevenLabsConfigured && !hosted && (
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
                    </div>
                  )}
                  <label>
                    I can help with
                    <textarea
                      required
                      rows={2}
                      minLength={3}
                      maxLength={160}
                      placeholder="I can test a prototype in Thai."
                      value={form.offer}
                      onChange={(e) => patch({ offer: e.target.value })}
                    />
                  </label>
                  <label>
                    I'm looking for
                    <textarea
                      required
                      rows={2}
                      minLength={3}
                      maxLength={160}
                      placeholder="I need a designer to review my demo."
                      value={form.ask}
                      onChange={(e) => patch({ ask: e.target.value })}
                    />
                  </label>
                  <label>
                    Icebreaker · optional
                    <input
                      maxLength={120}
                      value={form.spark}
                      onChange={(e) => patch({ spark: e.target.value })}
                    />
                  </label>
                </div>
              )}
            </div>
            <details className="extra">
              <summary>
                When to meet & profile link <small>Optional</small>
              </summary>
              <label>
                Availability
                <select value={form.time} onChange={(e) => patch({ time: e.target.value })}>
                  <option value="">No preference</option>
                  {event.times.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <label>
                How to meet
                <select value={form.mode} onChange={(e) => patch({ mode: e.target.value })}>
                  <option value="">No preference</option>
                  {event.modes.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label>
                Profile link
                <input
                  type="url"
                  maxLength={250}
                  value={form.link}
                  placeholder="https://…"
                  onChange={(e) => patch({ link: e.target.value.trim(), projectHighlights: null })}
                />
              </label>
              <small>You choose who can see these before you join.</small>
            </details>
          </>
        )}
        {step === 1 && (
          <>
            <div className="choices" role="group" aria-label="Your goal">
              {(Object.keys(goalTiles) as (keyof typeof goalTiles)[]).map((goal) => {
                const [label, Icon] = goalTiles[goal]
                return (
                  <button
                    type="button"
                    key={goal}
                    aria-label={label}
                    aria-pressed={form.goal === goal}
                    onClick={() => patch({ goal })}
                  >
                    <Icon size={20} />
                    {label}
                  </button>
                )
              })}
            </div>
            <fieldset>
              <legend>
                Into anything in particular? <small>Pick 1–3</small>
              </legend>
              <div className="row interests">
                {event.topics.map((topic) => {
                  const on = form.topics.includes(topic)
                  return (
                    <button
                      type="button"
                      key={topic}
                      className="chip"
                      aria-pressed={on}
                      disabled={!on && form.topics.length >= 3}
                      onClick={() =>
                        patch({
                          topics: on
                            ? form.topics.filter((t) => t !== topic)
                            : [...form.topics, topic],
                        })
                      }
                    >
                      {topic}
                    </button>
                  )
                })}
              </div>
            </fieldset>
            {room.capabilities?.exaConfigured && (
              <details>
                <summary>Add profiles with Exa (optional)</summary>
                <fieldset className="social-links">
                  <legend>
                    <Link2 size={16} /> Connect your profiles <small>Optional</small>
                  </legend>
                  <label className="social-input">
                    <span className="social-icon">
                      <LinkedInIcon />
                    </span>
                    <input
                      type="text"
                      placeholder="linkedin.com/in/handle or @handle"
                      maxLength={150}
                      value={socialLinks.linkedin}
                      onChange={(e) => updateSocialLink('linkedin', e.target.value)}
                    />
                  </label>
                  <label className="social-input">
                    <span className="social-icon">
                      <XIcon />
                    </span>
                    <input
                      type="text"
                      placeholder="x.com/handle or @handle"
                      maxLength={150}
                      value={socialLinks.x}
                      onChange={(e) => updateSocialLink('x', e.target.value)}
                    />
                  </label>
                  <label className="social-input">
                    <span className="social-icon">
                      <InstagramIcon />
                    </span>
                    <input
                      type="text"
                      placeholder="instagram.com/handle or @handle"
                      maxLength={150}
                      value={socialLinks.instagram}
                      onChange={(e) => updateSocialLink('instagram', e.target.value)}
                    />
                  </label>
                  <label className="social-input">
                    <span className="social-icon">
                      <Globe size={16} />
                    </span>
                    <input
                      type="url"
                      placeholder="https://… portfolio, GitHub, or any site"
                      maxLength={250}
                      value={socialLinks.website}
                      onChange={(e) => updateSocialLink('website', e.target.value)}
                    />
                  </label>
                </fieldset>
                {room.capabilities?.exaConfigured &&
                  getFilledUrls().length > 0 &&
                  !form.projectHighlights && (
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
                      {enrichError && (
                        <p className="hint" style={{ color: '#a33724' }}>
                          {enrichError}
                        </p>
                      )}
                    </div>
                  )}
                {form.projectHighlights && (
                  <HighlightsPreview
                    highlights={form.projectHighlights}
                    onClear={() => patch({ projectHighlights: null })}
                  />
                )}
                {form.projectHighlights ? (
                  <p className="hint">Highlights follow your profile link setting.</p>
                ) : getFilledUrls().length > 0 ? (
                  <p className="hint">
                    Tap preview to send these URLs to Exa for a reviewable summary.
                  </p>
                ) : null}
              </details>
            )}
          </>
        )}
        {step === 2 && (
          <>
            <div className="preview">
              <div className="split">
                <b>Members see</b>
                <button
                  type="button"
                  className="small-link"
                  aria-expanded={sharingOpen}
                  onClick={() => setSharingOpen(!sharingOpen)}
                >
                  <LockKeyhole size={14} /> {sharingOpen ? 'Done' : 'Sharing'}
                </button>
              </div>
              <Details card={membersSee} />
              {!!afterHello.length && (
                <p className="hint">
                  Once you both connect: {afterHello.join(', ').toLowerCase()}.
                </p>
              )}
              {sharingOpen && (
                <div className="share-list">
                  <p className="hint">
                    Members see your bot and nickname. Mutual means you both chose to connect.
                    Private means just you.
                  </p>
                  {shareKeys
                    .filter((key) => filled(form, key))
                    .map((key) => (
                      <label key={key}>
                        {shareLabels[key]}
                        <select
                          name={'audience-' + key}
                          value={form.sharing[key]}
                          onChange={(e) => pickShare(key, e.target.value as Audience)}
                        >
                          <option value="private">Private</option>
                          <option value="mutual">Mutual</option>
                          {key !== 'link' && <option value="members">Members</option>}
                        </select>
                      </label>
                    ))}
                </div>
              )}
            </div>
            <div className="route-box">
              <div className="split">
                <b>{staying ? 'Staying in ' + areas[form.route[0]] : 'Auto-hop · every 24s'}</b>
                <button
                  type="button"
                  className="small-link"
                  aria-expanded={routingOpen}
                  onClick={() => setRoutingOpen(!routingOpen)}
                >
                  <Pencil size={14} />
                  {routingOpen ? 'Done' : 'Edit route'}
                </button>
              </div>
              <ol className="trip" aria-label="Your route">
                {form.route.map((id, index) => (
                  <li key={id}>
                    {index > 0 && <ChevronRight size={15} />}
                    <img src={'/town/compact/' + art[id] + '.webp'} alt="" />
                    {areas[id]}
                  </li>
                ))}
              </ol>
              {routingOpen && (
                <>
                  <div className="row">
                    {areaIds.map((id) => {
                      const on = form.route.includes(id)
                      return (
                        <button
                          key={id}
                          className="chip"
                          type="button"
                          aria-pressed={on}
                          disabled={on && form.route.length === 1}
                          onClick={() =>
                            setRoute(on ? form.route.filter((a) => a !== id) : [...form.route, id])
                          }
                        >
                          {on && <Check size={14} />}
                          {areas[id]}
                        </button>
                      )
                    })}
                  </div>
                  {form.route.length > 1 && (
                    <>
                      <label>
                        First stop
                        <select
                          value={form.route[0]}
                          onChange={(e) =>
                            setRoute([
                              e.target.value as Area,
                              ...form.route.filter((id) => id !== e.target.value),
                            ])
                          }
                        >
                          {form.route.map((id) => (
                            <option key={id} value={id}>
                              {areas[id]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="check">
                        <input
                          type="checkbox"
                          checked={form.roam}
                          onChange={(e) => {
                            patch({ roam: e.target.checked })
                            remember(form.route, e.target.checked)
                          }}
                        />
                        Visit each stop automatically.
                      </label>
                    </>
                  )}
                </>
              )}
            </div>
            {room.chatEnabled && (
              <div className="auto-choice">
                <label className="check">
                  <input
                    type="checkbox"
                    checked={auto && form.sharing.area !== 'private'}
                    disabled={form.sharing.area === 'private'}
                    onChange={(e) => {
                      setAuto(e.target.checked)
                      setConsent(false)
                    }}
                  />
                  Let my bot start chats at my stops
                </label>
                <p className="hint">
                  {form.sharing.area === 'private'
                    ? 'Your area is private. Change Sharing to allow encounters.'
                    : 'Local bots use your shared card. Your chat partner can tell you crossed paths.'}
                </p>
              </div>
            )}
            <fieldset className="map-opt">
              <legend>Public town map</legend>
              <div>
                {(['Off map', 'Bot only', 'Bot + name'] as const).map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    aria-pressed={mapChoice === choice}
                    onClick={() =>
                      patch({ project: choice !== 'Off map', showName: choice === 'Bot + name' })
                    }
                  >
                    {choice === 'Off map' ? <EyeOff size={17} /> : <Bot kind={form.kind} />}
                    {choice}
                  </button>
                ))}
              </div>
              {form.project && (
                <p className="hint">
                  <MapPin size={14} /> Anyone can see your bot's location
                  {form.showName ? ' and nickname' : ''}.
                </p>
              )}
            </fieldset>
            {form.projectHighlights && (
              <>
                <p>
                  <strong>
                    Profile highlights ·{' '}
                    {form.sharing.link === 'mutual' ? 'Mutual only' : 'Private'}:
                  </strong>
                </p>
                <HighlightsPreview
                  highlights={form.projectHighlights}
                  onClear={() => patch({ projectHighlights: null })}
                />
              </>
            )}
            {room.me && (
              <p className="hint">
                Saving ends chats, steering and afterparty mode, and resets connections.
              </p>
            )}
            <label className="check">
              <input
                type="checkbox"
                required
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Save and share as shown for up to 8 hours.
              {room.chatEnabled ? ' Cleared after 10 min away.' : ' I can leave sooner.'}
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          {step > 0 && (
            <button
              type="button"
              className="quiet"
              disabled={sending}
              onClick={() => move(step - 1)}
            >
              Back
            </button>
          )}
          <button type="submit" className="primary" disabled={sending}>
            {sending
              ? 'Saving…'
              : step === 2
                ? room.me
                  ? 'Save changes'
                  : 'Join town'
                : step === 1
                  ? 'Review card'
                  : 'Continue'}{' '}
            <ArrowRight size={18} />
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
