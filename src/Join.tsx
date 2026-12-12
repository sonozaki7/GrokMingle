import { useState, type FormEvent } from 'react'
import { ArrowRight, Check, Dices, Eye, Link2 } from 'lucide-react'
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
} from '../shared/event'
import Bot from './Bot'
import { api, blank, errorText } from './api'
import './sharing.css'

const areaIds = Object.keys(areas) as Area[]
const memberFields = ['goal', 'topics', 'area', 'offer', 'ask', 'spark', 'time', 'mode'] as const
const shareLabels: Record<keyof Sharing, string> = {
  goal: 'Goal',
  topics: 'Topics',
  area: 'Area',
  offer: 'I can help with',
  ask: "I'd love help with",
  spark: 'Ask me about',
  time: 'When I’m free',
  mode: 'How we meet',
  link: 'Profile link',
}
const audienceName: Record<Audience, string> = {
  private: 'Private',
  mutual: 'Mutual',
  members: 'Members',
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

export function Avatar({ kind }: { kind: number }) {
  return (
    <div className="avatar">
      <Bot kind={kind} />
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
function AudienceField<T extends Audience>({
  name,
  label,
  value,
  options,
  onPick,
  note,
}: {
  name: string
  label: string
  value: T
  options: readonly T[]
  onPick: (option: T) => void
  note?: string
}) {
  return (
    <fieldset className="share">
      <legend className="sr-only">{label}</legend>
      <div className="share-line">
        <span aria-hidden="true">{label}</span>
        <div className="share-options">
          {options.map((option) => (
            <label key={option} className="share-option">
              <input
                type="radio"
                name={'audience-' + name}
                value={option}
                checked={value === option}
                onChange={() => onPick(option)}
              />
              {audienceName[option]}
            </label>
          ))}
        </div>
      </div>
      {note && <p className="hint">{note}</p>}
    </fieldset>
  )
}
export function Join({ room, finish }: { room: Room; finish: () => Promise<void> }) {
  const [form, setForm] = useState<Card>(() => {
    const base = { ...blank, ...(room.me ?? room.firstDraft) }
    // Editing starts at the current stop rather than teleporting a pinned bot.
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
  const [step, setStep] = useState(0)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [consent, setConsent] = useState(false)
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
        consent,
      })
      await finish()
    } catch (err) {
      setError(errorText(err))
    } finally {
      setSending(false)
    }
  }
  const preview: Card = {
    ...form,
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
  const keptPrivate = shareKeys
    .filter((field) => filled(preview, field) && preview.sharing[field] === 'private')
    .map((field) => shareLabels[field])
  const staying = !preview.roam || form.route.length < 2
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
            <p>
              Choose a nickname and a Grok Bot icon. Your goal helps your bot pick places to visit
              in {event.place}.
            </p>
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
                        ['Mango', 'Gecko', 'Cloud', 'Otter', 'Panda'][
                          Math.floor(Math.random() * 5)
                        ] +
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
                placeholder="I love slow travel, hiking and live music."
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
            <label>
              <Link2 size={16} /> Public profile or project <small>Optional</small>
              <input
                type="url"
                placeholder="https://…  LinkedIn, GitHub, X or any site"
                maxLength={250}
                value={form.link}
                onChange={(e) => patch({ link: e.target.value.trim() })}
              />
            </label>
            <p className="hint">
              Keep it blank, private, or share it only after you both say hello. We never fetch this
              link. Next you’ll confirm the stops your bot may visit.
            </p>
          </>
        )}
        {step === 2 && (
          <>
            <p>
              Your goal and interests suggest these stops. Your bot can explore, but only you send a
              hello.
            </p>
            <fieldset className="route-box">
              <legend>Your route</legend>
              <p className="route-line" aria-live="polite">
                {form.route.map((a) => areas[a]).join(' → ')}
              </p>
              <details className="custom">
                <summary>Change stops</summary>
                <ul className="stops" aria-label="Route stops">
                  {form.route.map((id, index) => (
                    <li key={id} className="stop">
                      <span className="stop-label">
                        {index + 1}. {areas[id]}
                        {index === 0 && <small>First</small>}
                      </span>
                      {index > 0 && (
                        <button
                          type="button"
                          className="chip"
                          aria-label={'Make ' + areas[id] + ' the first stop'}
                          onClick={() =>
                            setRoute([id, ...form.route.filter((stop) => stop !== id)])
                          }
                        >
                          Make first
                        </button>
                      )}
                      {form.route.length > 1 && (
                        <button
                          type="button"
                          className="chip"
                          aria-label={'Remove ' + areas[id]}
                          onClick={() => setRoute(form.route.filter((stop) => stop !== id))}
                        >
                          Remove
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {areaIds.some((id) => !form.route.includes(id)) && (
                  <div className="row">
                    {areaIds
                      .filter((id) => !form.route.includes(id))
                      .map((id) => (
                        <button
                          key={id}
                          type="button"
                          className="chip"
                          onClick={() => setRoute([...form.route, id])}
                        >
                          Add {areas[id]}
                        </button>
                      ))}
                  </div>
                )}
              </details>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!staying && form.roam}
                  disabled={form.route.length < 2}
                  onChange={(e) => {
                    const roam = e.target.checked && form.route.length > 1
                    patch({ roam })
                    remember(form.route, roam)
                  }}
                />
                Visit each stop automatically
              </label>
              <p className="hint">
                {staying
                  ? 'Staying in ' + areas[form.route[0]] + '.'
                  : 'Your bot moves every 24 seconds, even if you close this tab.'}
              </p>
            </fieldset>
            <details className="custom">
              <summary>Choose who sees each answer</summary>
              <div className="shares">
                <p className="hint">
                  Private means only you. Mutual means you both said hello. Members means anyone in
                  the room. Members always see your nickname and icon.
                </p>
                {memberFields
                  .filter((field) => filled(preview, field))
                  .map((field) => (
                    <AudienceField
                      key={field}
                      name={field}
                      label={shareLabels[field]}
                      value={form.sharing[field]}
                      options={['private', 'mutual', 'members']}
                      onPick={(option) => pickShare(field, option)}
                      note={
                        field === 'area'
                          ? 'If your bot is on the public map, people can still tell this area from where it stands.'
                          : undefined
                      }
                    />
                  ))}
                {form.link && (
                  <AudienceField
                    name="link"
                    label={shareLabels.link}
                    value={form.sharing.link}
                    options={['private', 'mutual']}
                    onPick={(option) => pickShare('link', option)}
                  />
                )}
              </div>
            </details>
            <div className="preview">
              <p className="see">What members see</p>
              <Details card={membersSee} />
              {afterHello.length > 0 && (
                <p className="hint">After you both say hello: {afterHello.join(', ')}.</p>
              )}
              {keptPrivate.length > 0 && (
                <p className="hint">Only you, for up to 8 hours: {keptPrivate.join(', ')}.</p>
              )}
            </div>
            <fieldset className="map-opt">
              <legend>Public town map</legend>
              <p className="hint">
                Anyone watching can see where a public bot goes, even if its area is hidden on the
                card.
              </p>
              <label className="check">
                <input
                  type="checkbox"
                  checked={form.project}
                  onChange={(e) => {
                    const project = e.target.checked
                    revise((prev) => ({
                      ...prev,
                      project,
                      showName: project ? prev.showName : false,
                    }))
                  }}
                />
                Show my bot and its place
              </label>
              <label className="check">
                <input
                  type="checkbox"
                  checked={form.project && form.showName}
                  disabled={!form.project}
                  onChange={(e) => patch({ showName: e.target.checked })}
                />
                Also show my nickname
              </label>
            </fieldset>
            {room.me && <p>Saving changes resets your hellos.</p>}
            <label className="check">
              <input
                required
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
              />
              Save my card for up to 8 hours and share only what I chose. I can leave and remove it
              sooner.
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          {step > 0 && (
            <button
              type="button"
              disabled={sending}
              className="quiet"
              onClick={() => move(step - 1)}
            >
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
