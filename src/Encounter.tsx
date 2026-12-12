import { useState } from 'react'
import { HeartHandshake, Pause, Play, SkipForward } from 'lucide-react'
import type { Room } from '../shared/event'
import { api, errorText } from './api'
import Chat from './Chat'
import Bot from './Bot'
import './encounter.css'

type Props = {
  room: Room
  refresh: () => Promise<void>
  hello: (target: string, want: boolean) => Promise<void>
}

export default function Encounter({ room, refresh, hello }: Props) {
  const peer = room.others.find((p) => p.id === room.encounter)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [minimized, setMinimized] = useState('')
  async function change(action: 'next' | 'pause' | 'resume') {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api('encounter', { action, target: peer?.id })
      setMinimized('')
      await refresh()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="bump" aria-label="Bot encounters">
      {peer ? (
        <>
          {minimized === peer.id ? (
            <button className="soft" type="button" onClick={() => setMinimized('')}>
              <Bot kind={peer.kind} /> Show chat with {peer.alias}
            </button>
          ) : (
            <Chat key={peer.id} peer={peer} close={() => setMinimized(peer.id)} />
          )}
          <div className="bump-actions">
            <button
              className="soft"
              type="button"
              disabled={busy}
              onClick={() => void hello(peer.id, !peer.invited)}
            >
              <HeartHandshake size={17} />{' '}
              {peer.meeting
                ? 'Disconnect'
                : peer.received
                  ? 'Connect back'
                  : peer.invited
                    ? 'Requested · Undo'
                    : 'Connect'}
            </button>
            <button
              className="quiet"
              type="button"
              disabled={busy}
              onClick={() => void change('next')}
            >
              <SkipForward size={15} /> Next bot
            </button>
          </div>
          <p className="hint">
            {peer.meeting ? (
              <>
                Connected · Find each other with <b>{peer.meeting}</b>
              </>
            ) : (
              'Chat is already open. Both connect to reveal mutual details and optional selfies.'
            )}
          </p>
        </>
      ) : (
        <div className="bump-search" role="status">
          <Bot kind={room.me!.kind} />
          <div>
            <b>{room.autoChat ? 'Looking for a bot nearby…' : 'Bot chats off'}</b>
            <p className="hint">
              {room.autoChat
                ? 'Stay here. Your first chat opens by itself.'
                : room.me?.sharing.area === 'private'
                  ? 'Edit your card to allow matching at your stops.'
                  : 'Turn on chats to meet a bot at your stop.'}
            </p>
          </div>
        </div>
      )}
      {room.me?.sharing.area !== 'private' && (
        <button
          className="quiet bump-toggle"
          disabled={busy}
          type="button"
          onClick={() => void change(room.autoChat ? 'pause' : 'resume')}
        >
          {room.autoChat ? (
            <>
              <Pause size={14} /> {peer ? 'End chat & pause' : 'Pause chats'}
            </>
          ) : (
            <>
              <Play size={14} /> Start bot chats
            </>
          )}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
