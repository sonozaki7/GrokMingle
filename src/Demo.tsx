import { base, storageKey } from './paths'
import { useEffect, useRef, useState } from 'react'
import { Play, Pause, Square, Volume2, VolumeX, ChevronRight, Users } from 'lucide-react'
import Bot from './Bot'
import './demo.css'

interface CastMember {
  id: string
  name: string
  kind: number
  home: string
}

interface Turn {
  id: string
  speaker: string
  text: string
}

interface Scene {
  id: string
  title: string
  goal: string
  turns: Turn[]
  matched: boolean
  meet?: string
  opener?: string
  code?: string
  reason?: string
  detail?: string
}

interface Script {
  cast: CastMember[]
  scenes: Scene[]
}

type PlayState = 'stopped' | 'playing' | 'paused'

export function DemoPlayer({ onClose }: { onClose: () => void }) {
  const [script, setScript] = useState<Script | null>(null)
  const [error, setError] = useState('')
  const [sceneIndex, setSceneIndex] = useState(0)
  const [turnIndex, setTurnIndex] = useState(0)
  const [playState, setPlayState] = useState<PlayState>('stopped')
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [loading, setLoading] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const nextAudioRef = useRef<HTMLAudioElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    fetch(base + '/api/demo/script')
      .then((r) => r.json())
      .then((data) => {
        if (data.error) throw new Error(data.error)
        setScript(data)
      })
      .catch((e) => setError(e.message || 'Failed to load demo script'))
  }, [])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
      audioRef.current?.pause()
      nextAudioRef.current?.pause()
    }
  }, [])

  const scene = script?.scenes[sceneIndex]
  const turn = scene?.turns[turnIndex]
  const speaker = script?.cast.find((c) => c.id === turn?.speaker)

  async function fetchAudio(text: string, speakerId: string): Promise<string | null> {
    try {
      const response = await fetch(base + '/api/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Participant': localStorage.getItem(storageKey) || '',
        },
        body: JSON.stringify({ text, speaker: speakerId }),
        signal: abortRef.current?.signal,
      })
      if (!response.ok) return null
      const blob = await response.blob()
      return URL.createObjectURL(blob)
    } catch {
      return null
    }
  }

  async function prefetchNext() {
    if (!scene || !audioEnabled) return
    const nextTurn = scene.turns[turnIndex + 1]
    if (!nextTurn) return

    const url = await fetchAudio(nextTurn.text, nextTurn.speaker)
    if (url && nextAudioRef.current) {
      nextAudioRef.current.src = url
      nextAudioRef.current.load()
    }
  }

  async function playTurn() {
    if (!turn || !audioEnabled) {
      advanceOrStop()
      return
    }

    setLoading(true)
    abortRef.current = new AbortController()

    const url = await fetchAudio(turn.text, turn.speaker)
    setLoading(false)

    if (!url) {
      if (window.speechSynthesis) {
        const utterance = new SpeechSynthesisUtterance(turn.text)
        utterance.onend = () => advanceOrStop()
        window.speechSynthesis.speak(utterance)
      } else {
        advanceOrStop()
      }
      return
    }

    if (audioRef.current) {
      audioRef.current.src = url
      audioRef.current.onended = () => {
        URL.revokeObjectURL(url)
        advanceOrStop()
      }
      audioRef.current.play().catch(() => advanceOrStop())
      prefetchNext()
    }
  }

  function advanceOrStop() {
    if (!scene) return
    if (turnIndex < scene.turns.length - 1) {
      setTurnIndex(turnIndex + 1)
    } else {
      setPlayState('stopped')
      setTurnIndex(0)
    }
  }

  useEffect(() => {
    if (playState === 'playing' && turn) {
      playTurn()
    }
  }, [playState, turnIndex, sceneIndex])

  function handlePlay() {
    if (playState === 'playing') {
      setPlayState('paused')
      audioRef.current?.pause()
      window.speechSynthesis?.pause()
    } else {
      setPlayState('playing')
      if (audioRef.current?.paused && audioRef.current.src) {
        audioRef.current.play()
      } else if (window.speechSynthesis?.paused) {
        window.speechSynthesis.resume()
      }
    }
  }

  function handleStop() {
    setPlayState('stopped')
    setTurnIndex(0)
    audioRef.current?.pause()
    window.speechSynthesis?.cancel()
    abortRef.current?.abort()
  }

  function selectScene(index: number) {
    handleStop()
    setSceneIndex(index)
  }

  if (error) {
    return (
      <div className="demo-panel">
        <header>
          <h2>Bot Chat Demo</h2>
          <button className="icon" onClick={onClose}>
            ×
          </button>
        </header>
        <p className="error">{error}</p>
      </div>
    )
  }

  if (!script || !scene) {
    return (
      <div className="demo-panel">
        <header>
          <h2>Bot Chat Demo</h2>
          <button className="icon" onClick={onClose}>
            ×
          </button>
        </header>
        <p>Loading demo…</p>
      </div>
    )
  }

  return (
    <div className="demo-panel">
      <header>
        <h2>
          <Users size={18} /> Bot Chat Demo
        </h2>
        <button className="icon" aria-label="Close demo" onClick={onClose}>
          ×
        </button>
      </header>

      <div className="scene-tabs">
        {script.scenes.map((s, i) => (
          <button
            key={s.id}
            className={i === sceneIndex ? 'active' : ''}
            onClick={() => selectScene(i)}
          >
            {s.title}
          </button>
        ))}
      </div>

      <div className="scene-info">
        <p className="goal">{scene.goal}</p>
      </div>

      <div className="dialogue">
        {scene.turns.map((t, i) => {
          const castMember = script.cast.find((c) => c.id === t.speaker)
          const isActive = i === turnIndex && playState !== 'stopped'
          const isPast =
            i < turnIndex || (i === turnIndex && playState === 'stopped' && turnIndex > 0)
          return (
            <div key={t.id} className={`turn ${isActive ? 'active' : ''} ${isPast ? 'past' : ''}`}>
              <div className="speaker">
                {castMember && <Bot kind={castMember.kind} />}
                <span>{castMember?.name || t.speaker}</span>
              </div>
              <p className="text">{t.text}</p>
            </div>
          )
        })}
      </div>

      <div className="outcome">
        {scene.matched ? (
          <>
            <p>
              <strong>Meet:</strong> {scene.meet}
            </p>
            <p>
              <strong>Opener:</strong> {scene.opener}
            </p>
            <p className="code">
              <strong>Code:</strong> {scene.code}
            </p>
          </>
        ) : (
          <>
            <p className="no-match">
              <strong>No Match:</strong> {scene.reason}
            </p>
            <p className="detail">{scene.detail}</p>
          </>
        )}
      </div>

      <div className="controls">
        <button
          className="play"
          onClick={handlePlay}
          disabled={loading}
          aria-label={playState === 'playing' ? 'Pause' : 'Play'}
        >
          {loading ? (
            <span className="loading">…</span>
          ) : playState === 'playing' ? (
            <Pause size={20} />
          ) : (
            <Play size={20} />
          )}
        </button>
        <button
          className="stop"
          onClick={handleStop}
          disabled={playState === 'stopped'}
          aria-label="Stop"
        >
          <Square size={18} />
        </button>
        <button
          className={`audio-toggle ${audioEnabled ? '' : 'muted'}`}
          onClick={() => setAudioEnabled(!audioEnabled)}
          aria-label={audioEnabled ? 'Mute audio' : 'Enable audio'}
        >
          {audioEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
        <span className="turn-indicator">
          Turn {turnIndex + 1} of {scene.turns.length}
        </span>
      </div>

      {!audioEnabled && <p className="hint">Audio disabled. Using visual playback only.</p>}

      <audio ref={audioRef} />
      <audio ref={nextAudioRef} preload="auto" />
    </div>
  )
}
