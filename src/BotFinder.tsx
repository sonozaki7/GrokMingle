import { useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { areas, event, type Visitor } from '../shared/event'
import Bot from './Bot'

// Deliberately takes map pins, never private member cards.
export function BotFinder({
  people,
  follow,
}: {
  people: Visitor[]
  follow: (bot: Visitor) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  return (
    <>
      <button
        type="button"
        className="find-bot"
        aria-haspopup="dialog"
        onClick={() => {
          setQuery('')
          setOpen(true)
          dialog.current?.showModal()
        }}
      >
        <Search size={15} />
        Find bot
      </button>
      <dialog
        ref={dialog}
        className="discover finder"
        aria-labelledby="find-title"
        onClose={() => setOpen(false)}
      >
        <div className="finder-head">
          <h2 id="find-title">Bots on this map</h2>
          <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <input
          type="search"
          aria-label="Find by nickname, icon or place"
          placeholder="Nickname, icon or place"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="finder-list">
          {open &&
            people
              .filter((bot) =>
                [bot.alias, event.bots[bot.kind], areas[bot.area]].some((field) =>
                  field.toLowerCase().includes(needle),
                ),
              )
              .map((bot) => (
                <button
                  key={bot.id}
                  type="button"
                  onClick={() => {
                    dialog.current?.close()
                    follow(bot)
                  }}
                >
                  <Bot kind={bot.kind} />
                  <b>{bot.alias || event.bots[bot.kind]}</b> <small>{areas[bot.area]}</small>
                </button>
              ))}
        </div>
        <p role="status">No matching bots on the map.</p>
      </dialog>
    </>
  )
}
