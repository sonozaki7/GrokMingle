import { testing } from './paths'
import { townArt } from './art'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  memo,
  type PointerEvent,
  type KeyboardEvent,
  type ReactNode,
  type CSSProperties,
} from 'react'
import { Focus, Minus, Pause, Play, Plus, UsersRound, X, Hand, MapPin } from 'lucide-react'
import { areas, event, suggestRoute, type Area, type Room, type Visitor } from '../shared/event'
import Bot from './Bot'
import { BotFinder } from './BotFinder'
import Market from './Market'
import { Hills, Scenery } from './Scenery'
import script from './demo/script.json'
import {
  box,
  width,
  height,
  groupLimit,
  mapCrowd,
  positionBots,
  spot,
  walk,
  type Point,
  type Sprite,
} from './world'
import './town.css'

const center = { x: width / 2, y: height / 2, zoom: 1 }
type Camera = typeof center
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))
function bound({ x, y, zoom }: Camera) {
  zoom = clamp(zoom, 1, 8)
  const dx = width / (2 * zoom),
    dy = height / (2 * zoom)
  return { zoom, x: clamp(x, dx, width - dx), y: clamp(y, dy, height - dy) }
}
const transform = (camera: Camera, depth = 1) =>
  'scale(' +
  camera.zoom +
  ') translate(' +
  (50 - (camera.x / width) * 100) * depth +
  '%,' +
  (50 - (camera.y / height) * 100) +
  '%)'

const samples: Record<Area, string[]> = {
  friends: ['Bean', 'Pip', 'Boba', 'Ziggy', 'Mochi', 'Rio'],
  builders: ['Joy', 'Patch', 'Pixel'],
  business: ['Koi', 'Idea', 'Maple'],
  travel: ['Sunny', 'Atlas', 'Fern'],
  hobbies: ['Melody', 'Jazz', 'Snap'],
}
const demo = Object.entries(samples).flatMap(([area, aliases], a) =>
  aliases.map((alias, i) => ({
    area: area as Area,
    alias,
    id: 'sample-' + alias,
    kind: (i + a * 2) % event.bots.length,
  })),
)
// Fictional guests fill an empty personal map, and each roamer follows the same
// recommendation rules as an attendee. The ordinary projector does not use them.
const tours = [
  ['Bean', suggestRoute('New friends', ['Photography'])],
  ['Sunny', suggestRoute('A travel buddy', ['Local life'])],
  ['Joy', suggestRoute('A collaborator', ['Startups'])],
  ['Koi', suggestRoute('Product feedback', ['AI agents'])],
  ['Melody', suggestRoute('A hobby partner', ['Hiking'])],
] as const
function previewAt(tick: number) {
  return demo.map((bot) => {
    const i = tours.findIndex(([name]) => name === bot.alias)
    if (i < 0) return bot
    const stops = tours[i][1]
    const step = Math.floor((tick + tours.length - i - 1) / tours.length)
    return { ...bot, area: stops[step % stops.length] }
  })
}

function Secret({
  name,
  position,
  children,
  story,
}: {
  name: string
  position: string
  children: ReactNode
  story: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        className={'secret ' + position}
        aria-label={name}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {children}
      </button>
      <dialog
        ref={dialog}
        className="discover"
        aria-label={name}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close()
        }}
      >
        <div className="discovery-card">
          <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
          <div className="eyebrow">Chiang Mai · Secret spot</div>
          <div className="keepsake">{children}</div>
          <h2>{name}</h2>
          <p>{story}</p>
        </div>
      </dialog>
    </>
  )
}

const Landmarks = memo(function Landmarks() {
  return (
    <>
      <Secret
        name="Balcony buddies"
        position="balcony"
        story="Two friends on the CMU skywalk. Take a screen break and ask the person next to you what they’re building."
      >
        <img src="/town/buddies.svg" alt="" />
      </Secret>
      <Secret
        name="The tiniest pitch"
        position="projector-secret"
        story="You found the projector inside the projector! Try pitching your idea to the person beside you in just seven words."
      >
        <Bot kind={4} />
      </Secret>
      <Secret
        name="One more seat"
        position="taxi-secret"
        story="Chiang Mai’s red trucks are shared rides. Ask a travel buddy: mountains before breakfast, or street food after sunset?"
      >
        <img src={townArt('taxi')} alt="" />
      </Secret>
      <Secret
        name="Tea break"
        position="tea-secret"
        story="A little nod to the tea bag in Marie’s hand. Trade a favorite song, photo or weekend hobby over a cup."
      >
        <img src={townArt('tea')} alt="" />
      </Secret>
      <Market />
      <Secret
        name="Meet Mango"
        position="cat-secret"
        story="Mango is the café’s lucky cat. Give someone who came alone a seat at your table."
      >
        <img className="town-cat" src="/town/cat.svg" alt="" />
      </Secret>
    </>
  )
})

const travelTime = 3800
function Resident({
  bot,
  follow,
  select,
  speaking,
  still,
}: {
  bot: Sprite
  follow: boolean
  select: () => void
  speaking: boolean
  still: boolean
}) {
  const prev = useRef(bot)
  const node = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    const last = prev.current
    prev.current = bot
    const el = node.current!
    if (still || bot.size < 40 || last.size < 40) {
      el.getAnimations().forEach((a) => a.cancel())
      return
    }
    if (last.area === bot.area && last.x === bot.x && last.y === bot.y) return
    const points = [last, ...walk(last.area, bot.area), bot]
    el.getAnimations().forEach((a) => a.cancel())
    el.animate(
      points.map((p) => box(p.x, p.y, bot.size, bot.size)),
      {
        duration: last.area === bot.area ? 520 : travelTime,
        easing: 'ease-in-out',
      },
    )
  }, [bot, still])
  const home = spot[bot.area]
  // A little sideways hop tangent to the circle; crowded groups stay in place.
  // Team mascots fidget less than guests.
  const stride = bot.size < 40 ? 0 : bot.id.startsWith('team-') ? 0.45 : 1
  const style: CSSProperties & Record<'--hop-x' | '--hop-y', string> = {
    ...box(bot.x, bot.y, bot.size, bot.size),
    animationDelay: -(bot.kind * 0.21) + 's',
    '--hop-x': (home.y - bot.y) * 0.62 * stride + '%',
    '--hop-y': (bot.x - home.x) * 0.16 * stride + '%',
  }
  return (
    <button
      ref={node}
      type="button"
      className={speaking ? 'resident speaking' : bot.size < 40 ? 'resident dense' : 'resident'}
      style={style}
      aria-label={'Follow ' + (bot.alias || event.bots[bot.kind] + ' bot')}
      aria-pressed={follow}
      onClick={select}
    >
      <Bot kind={bot.kind} />
      {bot.alias && <span>{bot.alias}</span>}
    </button>
  )
}

const labels: Record<Area, [number, number]> = {
  friends: [600, 98],
  builders: [165, 232],
  business: [175, 510],
  travel: [1032, 238],
  hobbies: [1030, 584],
}
const entries = Object.keys(spot) as Area[]
// Explicit crowd rehearsal only. The ordinary projector stays the four mascots.
const demoQuery =
  testing || !document.querySelector('meta[name=mingle-hosted]')
    ? new URLSearchParams(location.search).get('demo')
    : null
const rehearsalSize = demoQuery === '150' ? 150 : demoQuery === '100' ? 100 : 0
const sampleCrowd = Array.from({ length: Math.max(0, rehearsalSize - demo.length) }, (_, i) => ({
  id: 'extra-' + i,
  alias: 'Guest ' + (i + demo.length + 1),
  kind: i % event.bots.length,
  area: entries[(i + 1) % entries.length],
}))
const teamCast: Visitor[] = script.cast.map((member) => ({
  id: 'team-' + member.id,
  alias: member.name,
  kind: member.kind,
  area: member.home as Area,
}))

type Story = { speaker?: string; focus?: Area; matched: boolean; pair: string[] }
export default function TownMap({
  room,
  personal = false,
  story,
}: {
  room: Room
  personal?: boolean
  story?: Story
}) {
  const owner = personal ? room.me : null
  const [camera, setCamera] = useState<Camera>(() =>
    story
      ? center
      : owner
        ? { ...center, zoom: 2.8 }
        : window.innerWidth < 600
          ? { x: 600, y: 233, zoom: 1.68 }
          : center,
  )
  const [paused, setPaused] = useState(false)
  const [reduced, setReduced] = useState(
    () => matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [panning, setPanning] = useState(false)
  const [selected, setSelected] = useState(owner?.mapId || '')
  const [place, setPlace] = useState<Area>()
  const [tick, setTick] = useState(0)
  const drag = useRef<{ id: number; start: Camera; x: number; y: number; moved: boolean } | null>(
    null,
  )
  const blockClick = useRef(false)
  const world = useRef<HTMLDivElement>(null)
  const hills = useRef<HTMLDivElement>(null)
  const preview = room.total === 0 || (!personal && !story && !room.visitors.length)
  // Story, a personal phone, and an explicit crowd rehearsal keep their own casts.
  const teamStage = !personal && !story && !rehearsalSize
  const focus = story?.focus
  const scripted = !!story
  useEffect(() => {
    if (!scripted) return
    setSelected('')
    setPlace(undefined)
    setCamera(
      focus
        ? bound(
            focus === 'friends' ? { x: 600, y: 280, zoom: 2.05 } : { ...spot[focus], zoom: 2.45 },
          )
        : center,
    )
  }, [focus, scripted])
  const still = paused || reduced
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const changed = () => setReduced(query.matches)
    query.addEventListener('change', changed)
    return () => query.removeEventListener('change', changed)
  }, [])
  useEffect(() => {
    if (!preview || still || teamStage) return
    const timer = setInterval(() => setTick((t) => t + 1), 5700)
    return () => clearInterval(timer)
  }, [preview, still, teamStage])
  let people: Visitor[] = teamStage ? room.visitors : preview ? previewAt(tick) : room.visitors
  if (preview && rehearsalSize) people = people.concat(sampleCrowd)
  // The owner's view is private. The projector never asks for a member card.
  if (owner)
    people = [
      ...people.filter((p) => p.id !== owner.mapId),
      { id: owner.mapId, alias: 'You', kind: owner.kind, area: owner.area },
    ]
  const taken = new Set(
    people.map((p) => p.alias.trim().toLowerCase()).filter((name) => name && name !== 'you'),
  )
  // Mascots are not guests: they never enter the totals, the cap, or the finder.
  const mascots = teamStage ? teamCast.filter((bot) => !taken.has(bot.alias.toLowerCase())) : []
  // Live arrivals keep their places. Only a full district yields its slots to the newest.
  const {
    bots: visible,
    counts,
    grouped,
  } = mapCrowd(people, place, [selected, owner?.mapId ?? ''], !preview && !story)
  const bots = positionBots([...visible, ...mascots])
  const chosen = bots.find((bot) => bot.id === selected)
  useEffect(() => {
    if (selected && !chosen) setSelected('')
  }, [selected, chosen])
  const previous = useRef<Sprite | undefined>(undefined)
  const lastZoom = useRef(camera.zoom)
  const tracking = useRef<Animation[]>([])
  const active = chosen
    ? bound({ ...chosen, zoom: camera.zoom === 1 ? 2.25 : camera.zoom })
    : camera
  useLayoutEffect(() => {
    const last = previous.current
    previous.current = chosen
    const layers = [world.current!, hills.current!]
    // Keep the camera on the same footpath as the followed mascot.
    if (!chosen || last?.id !== chosen.id || still || camera.zoom !== lastZoom.current) {
      tracking.current.forEach((animation) => animation.cancel())
      tracking.current = []
    } else if (last.area !== chosen.area) {
      const points = [last, ...walk(last.area, chosen.area), chosen]
      tracking.current = layers.map((el, i) =>
        el.animate(
          points.map((p) => ({
            transform: transform(bound({ ...p, zoom: active.zoom }), i === 0 ? 1 : 0.42),
          })),
          { duration: travelTime, easing: 'ease-in-out' },
        ),
      )
    }
    lastZoom.current = camera.zoom
  })
  function move(to: Camera) {
    setSelected('')
    setPlace(undefined)
    setCamera(bound(to))
  }
  function visit(area: Area) {
    setSelected('')
    setPlace(area)
    const { x, y } = spot[area]
    const crowded = (counts.get(area) ?? 0) > groupLimit
    setCamera(
      crowded
        ? bound({ x, y, zoom: 3.65 })
        : bound({ x, y: y - 114, zoom: area === 'business' || area === 'hobbies' ? 2.48 : 1.72 }),
    )
  }
  function track(bot: Visitor) {
    setPlace(undefined)
    setCamera(bound({ ...spot[bot.area], zoom: 2.5 }))
    setSelected(bot.id)
  }
  function follow(bot: Sprite) {
    if (chosen?.id === bot.id) {
      move(active)
      return
    }
    track(bot)
  }
  function zoom(by: number) {
    const next = bound({ ...active, zoom: active.zoom + by })
    if (next.zoom === 1) move(center)
    else if (place && next.zoom < 1.7) move(next)
    else setCamera(next)
  }
  function keys(e: KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey || (e.target as Element).closest('dialog')) return
    const { x, y } = active
    const z = active.zoom === 1 ? 1.5 : active.zoom
    const step = 115 / z
    switch (e.key) {
      case 'ArrowLeft':
      case 'a':
        move({ y, zoom: z, x: x - step })
        break
      case 'ArrowRight':
      case 'd':
        move({ y, zoom: z, x: x + step })
        break
      case 'ArrowUp':
      case 'w':
        move({ x, zoom: z, y: y - step })
        break
      case 'ArrowDown':
      case 's':
        move({ x, zoom: z, y: y + step })
        break
      case '+':
      case '=':
        zoom(0.5)
        break
      case '-':
        zoom(-0.5)
        break
      case 'Home':
        move(center)
        break
      default:
        return
    }
    e.preventDefault()
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('dialog')) return
    blockClick.current = false
    drag.current = { id: e.pointerId, start: active, x: e.clientX, y: e.clientY, moved: false }
  }
  function pan(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 6) return
      e.currentTarget.setPointerCapture(d.id)
      d.moved = true
      setPanning(true)
    }
    const { x, y } = d.start
    const zoom = d.start.zoom === 1 ? 1.48 : d.start.zoom
    const next = bound({
      x: x - (dx * width) / e.currentTarget.clientWidth / zoom,
      y: y - (dy * height) / e.currentTarget.clientHeight / zoom,
      zoom,
    })
    if (
      place &&
      zoom >= 1.7 &&
      Math.abs(next.x - spot[place].x) < width / zoom / 2 &&
      Math.abs(next.y - spot[place].y) < height / zoom / 2
    )
      setCamera(next)
    else move(next)
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== e.pointerId) return
    blockClick.current = drag.current.moved
    drag.current = null
    setPanning(false)
  }
  return (
    <section className="stage" aria-label="Explore GrokTown">
      <div className="map-tools">
        <div className="count">
          <UsersRound size={16} />
          {story
            ? 'Team simulation'
            : preview
              ? rehearsalSize
                ? rehearsalSize + ' sample bots'
                : teamStage
                  ? room.total + ' joined'
                  : room.total
                    ? room.total + ' joined · Sample bots'
                    : 'Sample bots'
              : room.total + ' joined'}
        </div>
        {grouped ? (
          <BotFinder people={people} follow={track} />
        ) : (
          <span className="move-hint">
            <Hand size={15} /> Drag to explore
          </span>
        )}
        <label className="find-place">
          <MapPin size={16} />
          <select
            aria-label="Find a place"
            value={place ?? (active.zoom === 1 ? 'all' : '')}
            onChange={(e) =>
              e.target.value === 'all' ? move(center) : visit(e.target.value as Area)
            }
          >
            <option disabled value="">
              Find a place
            </option>
            <option value="all">Whole town</option>
            {entries.map((k) => (
              <option key={k} value={k}>
                {areas[k]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={'map' + (still ? ' still' : '') + (panning ? ' dragging' : '')}>
        <div
          className="viewport"
          tabIndex={0}
          role="region"
          aria-label="Town map. Select a sign or a bot to zoom in. Drag or use arrow keys to move, plus and minus to zoom, Home for the whole town."
          onKeyDown={keys}
          onPointerDown={down}
          onPointerMove={pan}
          onPointerUp={up}
          onPointerCancel={up}
          onLostPointerCapture={up}
          onDragStart={(e) => e.preventDefault()}
          onClickCapture={(e) => {
            if (blockClick.current && e.detail) {
              e.stopPropagation()
              blockClick.current = false
            }
          }}
          onFocus={(e) => {
            if (
              e.target === e.currentTarget ||
              !e.target.matches(':focus-visible') ||
              e.target.closest('dialog')
            )
              return
            const el = e.target.getBoundingClientRect(),
              view = e.currentTarget.getBoundingClientRect()
            if (
              el.left < view.left ||
              el.right > view.right ||
              el.top < view.top ||
              el.bottom > view.bottom
            )
              move(center)
          }}
        >
          <div ref={hills} className="world" style={{ transform: transform(active, 0.42) }}>
            <Hills />
          </div>
          <div ref={world} className="world" style={{ transform: transform(active) }}>
            <Scenery />
            <Landmarks />
            {entries.map((area) => (
              <button
                key={area}
                className="waypoint"
                aria-label={
                  'Explore ' +
                  areas[area] +
                  ' · ' +
                  spot[area].title +
                  (grouped ? ' · ' + (counts.get(area) ?? 0) + ' bots' : '')
                }
                style={{
                  left: (labels[area][0] / width) * 100 + '%',
                  top: (labels[area][1] / height) * 100 + '%',
                }}
                onClick={() => visit(area)}
              >
                {areas[area]}
                {grouped && <span>{counts.get(area) ?? 0}</span>}
              </button>
            ))}
            {bots.map((bot) => (
              <Resident
                bot={bot}
                key={bot.id}
                speaking={
                  story?.speaker === bot.id || (!!story?.matched && story.pair.includes(bot.id))
                }
                follow={bot.id === chosen?.id}
                select={() => follow(bot)}
                still={still}
              />
            ))}
          </div>
        </div>
      </div>
      {preview && rehearsalSize > 0 && !personal && !story && (
        <span className="sample-mark">{rehearsalSize} sample bots</span>
      )}
      <div className="map-actions">
        <div className="map-prompt" aria-live="polite">
          {chosen ? (
            <>
              <b>{chosen.alias || event.bots[chosen.kind]}</b> · {spot[chosen.area].title}
              <button className="icon" aria-label="Stop following" onClick={() => move(center)}>
                <X />
              </button>
            </>
          ) : place ? (
            <>
              <b>{spot[place].title}</b> ·{' '}
              {grouped ? (counts.get(place) ?? 0) + ' on the map' : spot[place].question}
            </>
          ) : !people.length && !mascots.length ? (
            'Bots appear here when their owners opt in.'
          ) : grouped ? (
            'Tap a sign to see all bots there.'
          ) : (
            'Tap a bot to follow it, or a sign to visit.'
          )}
        </div>
        <div className="camera-buttons">
          {owner && chosen?.id !== owner.mapId && (
            <button
              className="soft follow-me"
              onClick={() => follow(bots.find((b) => b.id === owner.mapId)!)}
            >
              Find me
            </button>
          )}
          <button
            className="icon"
            aria-label="Zoom out"
            disabled={active.zoom <= 1}
            onClick={() => zoom(-0.5)}
          >
            <Minus />
          </button>
          <button
            className="icon"
            aria-label="Zoom in"
            disabled={active.zoom >= 8}
            onClick={() => zoom(0.5)}
          >
            <Plus />
          </button>
          <button
            className="icon"
            aria-label="Show whole town"
            title="Show whole town"
            onClick={() => move(center)}
          >
            <Focus />
          </button>
          {!reduced && (
            <button
              className="icon"
              aria-label={paused ? 'Resume motion' : 'Pause motion'}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play /> : <Pause />}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
