import { base } from '../paths'
import { useEffect, useState } from 'react'
import { ArrowRight, Check, Pause, Play, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react'
import type { Area, Room } from '../../shared/event'
import TownMap from '../TownMap'
import Bot from '../Bot'
import script from './script.json'
import { approvedBrief, clip } from './media'
import './team.css'

type Scene = (typeof script.scenes)[number]
const cast = (id: string) => script.cast.find((c) => c.id === id)!
const pair = (scene: Scene) => scene.turns.slice(0, 2).map((t) => cast(t.speaker))
const isMatchScene = (scene: Scene): scene is Scene & { matched: true; meet: string; opener: string; code: string } =>
  scene.matched === true

// Independent of the room: no session, polling, live attendees, hellos or API writes.
export default function TeamDemo() {
  const [scene, setScene] = useState(script.scenes[0])
  return (
    <main className="theater">
      <nav>
        <div className="logo">
          <span>
            <Sparkles size={24} />
          </span>
          Grok<span>Mingle</span>
        </div>
        <div className="sim-label">Scripted simulation</div>
        <a className="back" href={base + '/'}>
          Open town <ArrowRight size={16} />
        </a>
      </nav>
      <header className="intro">
        <h1>When bots meet</h1>
        <div className="row" role="group" aria-label="Choose a conversation">
          {script.scenes.map((s) => (
            <button
              type="button"
              className="chip"
              key={s.id}
              aria-pressed={scene === s}
              onClick={() => setScene(s)}
            >
              {pair(s)
                .map((p) => p.name)
                .join(' + ')}
            </button>
          ))}
        </div>
      </header>
      <Conversation key={scene.id} scene={scene} />
    </main>
  )
}

function Conversation({ scene }: { scene: Scene }) {
  const [first, second] = pair(scene)
  const [step, setStep] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [mute, setMute] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const { turns } = scene
  const line = turns[step]
  const exchange = turns.slice(0, step + 1).slice(-2)
  const decision = step - turns.length
  const matched = isMatchScene(scene) && decision === 2
  const noMatchOutcome = !scene.matched && step >= turns.length
  const hasAudio = turns.some((t) => clip(t.id))
  const brief = first.id === 'so' ? approvedBrief() : ''
  const destination = second.home as Area
  const room: Room = {
    total: script.cast.length,
    me: null,
    paired: false,
    firstDraft: null,
    others: [],
    joinUrl: '',
    publicBotUrl: '',
    visitors: script.cast.map((c) => ({
      id: c.id,
      alias: c.name,
      kind: c.kind,
      area: c.id === first.id && step >= 0 ? destination : (c.home as Area),
    })),
    capabilities: { exaConfigured: false, elevenLabsConfigured: false },
  }

  useEffect(() => {
    if (!playing || !line) return
    const next = () => {
      if (step === turns.length - 1) setPlaying(false)
      setStep(step + 1)
    }
    const path = !mute && clip(line.id)
    const delay = Math.max(4500, line.text.split(' ').length * 290)
    let timer = window.setTimeout(next, path ? 15000 : delay)
    if (!path) return () => clearTimeout(timer)
    const voice = new Audio(path)
    let active = true
    const captions = () => {
      if (!active) return
      setUnavailable(true)
      clearTimeout(timer)
      timer = window.setTimeout(next, delay)
    }
    voice.onended = () => {
      clearTimeout(timer)
      timer = window.setTimeout(next, 450)
    }
    voice.onerror = captions
    voice.play().catch(captions)
    return () => {
      active = false
      clearTimeout(timer)
      voice.onended = null
      voice.onerror = null
      voice.pause()
    }
  }, [line, step, turns, playing, mute])

  function reset() {
    setPlaying(false)
    setStep(-1)
    setUnavailable(false)
  }
  function advance() {
    setPlaying(false)
    setStep(step + 1)
  }
  return (
    <div className={matched ? 'layout cheers' : 'layout'}>
      <TownMap
        room={room}
        story={{
          speaker: line?.speaker,
          focus: step >= 1 ? destination : undefined,
          matched,
          pair: [first.id, second.id],
        }}
      />
      <aside className="script-panel" aria-label="Simulated Grok Bot conversation">
        <div className="scene-header">
          <div>
            <div className="eyebrow">
              Grok Bots - {first.name} + {second.name}
            </div>
            <h2>{scene.title}</h2>
          </div>
          {hasAudio && (
            <button
              className="icon"
              aria-label={mute ? 'Enable voice' : 'Mute voice'}
              onClick={() => setMute(!mute)}
            >
              {mute ? <VolumeX /> : <Volume2 />}
            </button>
          )}
          {step >= 0 && (
            <button className="icon" aria-label="Reset scene" onClick={reset}>
              <RotateCcw />
            </button>
          )}
        </div>
        {step < 0 ? (
          <div className="meet-start">
            <div className="duo">
              <Bot kind={first.kind} />
              <Sparkles size={22} />
              <Bot kind={second.kind} />
            </div>
            <p>{scene.goal}</p>
            {brief && (
              <div className="profile-brief">
                <strong>So - Exa profile preview</strong>
                <p>{brief}</p>
              </div>
            )}
            <small>Fictional dialogue. No live messages.</small>
          </div>
        ) : matched ? (
          <div className="meet-ticket" role="status">
            <div className="duo">
              <Bot kind={first.kind} />
              <span aria-hidden="true">🏮</span>
              <Bot kind={second.kind} />
            </div>
            <div className="eyebrow">Both said hello - Sample code</div>
            <h2>{scene.code}</h2>
            <b>{scene.meet}</b>
            <p>{scene.opener}</p>
          </div>
        ) : noMatchOutcome ? (
          <div className="meet-ticket no-match" role="status">
            <div className="duo">
              <Bot kind={first.kind} />
              <span aria-hidden="true">👋</span>
              <Bot kind={second.kind} />
            </div>
            <div className="eyebrow">No Match</div>
            <h2>{'reason' in scene ? scene.reason : 'Different vibes'}</h2>
            <p>{'detail' in scene ? scene.detail : ''}</p>
          </div>
        ) : (
          <div className="lines" role="log" aria-label="Conversation">
            {exchange.map((turn) => {
              const who = cast(turn.speaker)
              return (
                <div key={turn.id} className={'line' + (who.id === first.id ? '' : ' reply')}>
                  <Bot kind={who.kind} />
                  <div>
                    <b>{who.name}'s bot</b>
                    <p>{turn.text}</p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        {unavailable && line && (
          <small role="status">Voice unavailable - continuing with captions</small>
        )}
        {decision >= 0 && !matched && !noMatchOutcome && (
          <p className="decision" role="status">
            {decision === 0
              ? 'The bots made a suggestion. Both people decide.'
              : first.name + ' said hello. Nothing unlocks until ' + second.name + ' agrees.'}
          </p>
        )}
        <div className="actions">
          {matched || noMatchOutcome ? (
            <button
              className="primary"
              onClick={() => {
                reset()
                setStep(0)
                setPlaying(true)
              }}
            >
              <RotateCcw size={17} /> Replay
            </button>
          ) : decision >= 0 && scene.matched ? (
            <button className="primary" onClick={advance}>
              <Check size={19} /> Simulate {decision === 0 ? first.name : second.name}'s hello
            </button>
          ) : step === turns.length - 1 && !scene.matched ? (
            <button className="primary" onClick={advance}>
              <ArrowRight size={17} /> See outcome
            </button>
          ) : (
            <>
              <button
                className="primary"
                onClick={() => {
                  if (step < 0) setStep(0)
                  setPlaying(!playing)
                }}
              >
                {playing ? <Pause size={18} /> : <Play size={18} />}
                {playing ? 'Pause' : step < 0 ? 'Play conversation' : 'Play'}
              </button>
              <button className="quiet" onClick={advance}>
                Next <ArrowRight size={15} />
              </button>
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
