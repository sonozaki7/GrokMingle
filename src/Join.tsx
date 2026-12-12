import { useState, type FormEvent } from 'react'
import { ArrowRight, Check, Dices, Eye, Link2 } from 'lucide-react'
import { event, type Card, type Room } from '../shared/event'
import Bot from './Bot'
import { api, blank, errorText } from './api'

export function Avatar({ kind }: { kind: number }) {
  return (
    <div className="avatar">
      <Bot kind={kind} />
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
  function patch(fields: Partial<Card>) {
    setForm((prev) => ({ ...prev, ...fields }))
    setConsent(false)
    setError('')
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
            <p className="hint">Only shared after you both say hello. We never fetch this link.</p>
          </>
        )}
        {step === 2 && (
          <>
            <p>Room members can read this card. Your link stays hidden until you both say hello.</p>
            <Details card={{ ...form, link: '' }} />
            {form.link && <p>Mutual connections only: {form.link}</p>}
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
