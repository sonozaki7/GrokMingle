import { useRef, useState } from 'react'
import {
  Flag,
  X,
  type LucideIcon,
  Rocket,
  GraduationCap,
  BookOpen,
  Mountain,
  House,
  Leaf,
  Sailboat,
  CodeXml,
  Gem,
  Globe,
  Soup,
  Cookie,
  Sprout,
  Coffee,
  CupSoda,
  Flower,
  HeartHandshake,
} from 'lucide-react'
import { banners, type Banner } from './banners'
import { box } from './world'
import Bot from './Bot'
import './market.css'

const marks: Record<string, LucideIcon> = {
  SpaceXSI: Rocket,
  'CMU · Faculty of Economics': GraduationCap,
  Mexty: BookOpen,
  'Nomad Summit': Mountain,
  'Alt Co-Living': House,
  WellNest: Leaf,
  'Nomad’s Ark': Sailboat,
  'tibor.io': CodeXml,
  ETHChiangmai: Gem,
  depa: Globe,
  '9 Siblings': Soup,
  'Van Sweet Stroopwafels': Cookie,
  'Hummus Garden': Sprout,
  'Box Coffee': Coffee,
  'Monsoon Tea': CupSoda,
  'Amazing Thailand': Flower,
  'AI Humans': HeartHandshake,
}

const hosts = [
  { name: 'Tibor', x: 444, y: 234, hint: 'Spot the “Tee” badge and the laptop.' },
  { name: 'Marie', x: 550, y: 213, hint: 'Camera ready. Time for a team photo!' },
  { name: 'Alex', x: 650, y: 213, hint: 'Look for the tiny red heart on his white polo.' },
  { name: 'Cliffton', x: 756, y: 234, hint: 'Green sweatshirt, notebook tucked under one arm.' },
]
type Host = (typeof hosts)[number]
// One permanent stand per sponsor, distributed across both riverbanks.
const stands = [
  [288, 243],
  [400, 293],
  [800, 293],
  [431, 389],
  [769, 389],
  [53, 230],
  [36, 383],
  [299, 380],
  [905, 242],
  [1157, 242],
  [902, 380],
  [1161, 380],
  [456, 547],
  [552, 547],
  [648, 547],
  [744, 547],
  [427, 627],
  [506, 627],
  [585, 627],
  [664, 627],
  [743, 627],
  [900, 586],
]

export function Poster({ item }: { item: Banner }) {
  const { paper, ink, accent, lines, name } = item
  const Mark = marks[name] ?? Flag
  const welcome = name === 'Grok Bot'
  return (
    <svg aria-hidden="true" viewBox="0 0 80 166" fill={ink} className="poster">
      <g shapeRendering="crispEdges">
        <path fill="#77472c" opacity=".23" d="M4 153h72v4h4v5H69v3H12v-3H1v-6h3z" />
        <path fill="#4d3534" d="M13 147h12v13H9v-5h4zm42 0h12v8h4v5H55zM4 4h72v149H4z" />
        <path fill="#b5a38c" d="M6 3h68v147H6z" />
        <path fill={paper} d="M8 6h64v139H8z" />
        <path fill="#fff5d7" d="M6 1h68v3H6zM6 145h68v3H6z" />
        <path fill="#513633" d="M3 0h74v2H3zM2 2h3v5H2zM75 2h3v5h-3z" />
      </g>
      {welcome ? (
        <>
          <text x="40" y="24" fontSize="12" fontWeight="800">
            Welcome
          </text>
          {[
            [4, 11, 29],
            [0, 43, 46],
            [2, 13, 98],
            [5, 41, 112],
          ].map(([kind, x, y]) => (
            <Bot key={kind} kind={kind} x={x} y={y} />
          ))}
        </>
      ) : (
        <>
          <g transform="translate(40 40)">
            {name === 'ElevenLabs' ? (
              <path d="M-11-15h8v30h-8zM3-15h8v30H3z" />
            ) : name === 'Exa' ? (
              <path
                d="M0-16 16 11 0 17-16 11zM0-16V5l16 6M0 5-16 11"
                fill="none"
                stroke={ink}
                strokeWidth="4"
              />
            ) : name === 'Convex' ? (
              <g>
                {['#e98619', '#df4262', '#713fb3'].map((fill, i) => (
                  <path
                    key={fill}
                    fill={fill}
                    transform={'rotate(' + 120 * i + ')'}
                    d="M-16-2Q-11-24 12-12Q1-13-2-6L-4 3Z"
                  />
                ))}
              </g>
            ) : name === 'Cursor' ? (
              <path d="M0-17 15-8V9L0 17-15 9V-8ZM-13-7 0 14 12-6Z" fillRule="evenodd" />
            ) : (
              <Mark x={-16} y={-16} width={32} height={32} color={ink} strokeWidth={2.5} />
            )}
          </g>
          <g shapeRendering="crispEdges">
            <path fill={accent} d="M8 120h6v-7h6v-6h6v-6h6v6h6v6h6v6h8v-5h6v-5h6v-5h8v41H8z" />
            <path opacity=".5" fill={paper} d="M8 130h10v-5h8v-5h8v6h8v-7h9v-5h6v-4h6v6h9v29H8z" />
            <path fill={ink} d="M8 136h12v-4h10v-3h8v4h10v4h10v-5h14v13H8z" />
          </g>
        </>
      )}
      {lines.map((line, i) => (
        <text
          key={line}
          x="40"
          y={84 + (i - (lines.length - 1) / 2) * 16}
          fontSize={Math.min(
            lines.length === 2 ? 16 : 24,
            (line === line.toUpperCase() ? 79 : 95) / line.length,
          )}
          fontWeight="900"
          letterSpacing="-.4"
        >
          {line}
        </text>
      ))}
    </svg>
  )
}

export default function Market() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [detail, setDetail] = useState<Host | Banner>()
  const [found, setFound] = useState<string[]>([])
  function show(item: Host | Banner) {
    setDetail(item)
    if ('hint' in item && !found.includes(item.name)) setFound([...found, item.name])
    dialog.current?.showModal()
  }
  return (
    <>
      {banners.map((item, i) => (
        <button
          key={item.name}
          className="stand"
          aria-label={item.name + ' banner'}
          aria-haspopup="dialog"
          style={box(stands[i][0], stands[i][1], 43, 82)}
          onClick={() => show(item)}
        >
          <Poster item={item} />
        </button>
      ))}
      {hosts.map((host) => (
        <button
          key={host.name}
          className="organizer"
          aria-label={'Meet ' + host.name}
          aria-haspopup="dialog"
          style={box(host.x, host.y, 65, 84)}
          onClick={() => show(host)}
        >
          <span className="npc-name">{host.name}</span>
          <img src={'/town/' + host.name.toLowerCase() + '.webp'} alt="" />
        </button>
      ))}
      <dialog
        className="discover"
        aria-labelledby="discovery-name"
        ref={dialog}
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close()
        }}
      >
        {detail && (
          <div className="discovery-card">
            <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}>
              <X />
            </button>
            {'hint' in detail ? (
              <>
                <div className="eyebrow">
                  Crew · {found.length} of {hosts.length} found
                </div>
                <div className="souvenir">
                  {(found.length === hosts.length ? hosts : [detail]).map((h) => (
                    <img
                      key={h.name}
                      src={'/town/' + h.name.toLowerCase() + '.webp'}
                      alt={h.name}
                    />
                  ))}
                </div>
                <h2 id="discovery-name">You found {detail.name}!</h2>
                <p>
                  {found.length === hosts.length
                    ? 'Thanks, Tibor, Marie, Alex and Cliffton, for bringing Chiang Mai’s builders together!'
                    : detail.hint}
                </p>
              </>
            ) : (
              <>
                <div className="eyebrow">{detail.role}</div>
                <Poster item={detail} />
                <h2 id="discovery-name">{detail.name}</h2>
                <p>
                  <strong>Ask someone nearby</strong>
                  <br />
                  {detail.question}
                </p>
              </>
            )}
          </div>
        )}
      </dialog>
    </>
  )
}
