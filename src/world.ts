import type { Area, Visitor } from '../shared/event'

// Permanent world coordinates. The camera moves independently of people.
export const width = 1200
export const height = 760
export type Point = { x: number; y: number }
export const spot: Record<Area, Point & { title: string; question: string }> = {
  friends: {
    x: 600,
    y: 351,
    title: 'Café square',
    question: 'Who’s up for khao soi after the pitches?',
  },
  builders: {
    x: 168,
    y: 333,
    title: 'CMU campus',
    question: 'What would you build with one more teammate?',
  },
  business: { x: 171, y: 688, title: 'Room 1', question: 'Who would be your first customer?' },
  travel: {
    x: 1032,
    y: 333,
    title: 'Red taxi stop',
    question: 'A slow café weekend or a sunrise hike?',
  },
  hobbies: { x: 1029, y: 688, title: 'Tea house', question: 'Which hobby could you teach me?' },
}
export const scale = (x: number, y: number) => ({
  left: (x / width) * 100 + '%',
  top: (y / height) * 100 + '%',
})
export const box = (x: number, y: number, w: number, h: number) => ({
  ...scale(x - w / 2, y - h / 2),
  width: (w / width) * 100 + '%',
  height: (h / height) * 100 + '%',
})

// Footpaths skirt the open classroom and the tea house. East/west traffic
// uses the market lane, with footbridges to the two south-bank stops.
const south = (a: Area) => a === 'business' || a === 'hobbies'
function toLane(a: Area): Point[] {
  if (!south(a)) return []
  const x = a === 'business' ? 375 : 825
  return [
    { x, y: 688 },
    { x, y: 337 },
  ]
}
export function walk(from: Area, to: Area): Point[] {
  if (from === to) return []
  if (south(from) && south(to)) return [{ x: 600, y: 688 }]
  return [...toLane(from), ...toLane(to).reverse()]
}

export type Sprite = Visitor & Point & { size: number }
export function positionBots(people: Visitor[]): Sprite[] {
  const groups = new Map<Area, Visitor[]>()
  for (const p of people) {
    if (!groups.has(p.area)) groups.set(p.area, [])
    groups.get(p.area)!.push(p)
  }
  const result: Sprite[] = []
  for (const [area, group] of groups) {
    const home = spot[area]
    const n = group.length
    // Leave the cat a clearing. In a crowd use several rows, not pages.
    const columns = Math.ceil(Math.sqrt(n * 2.6))
    const rows = Math.ceil(n / columns)
    group.forEach((p, i) => {
      const angle = (Math.PI * 2 * i) / n + (n === 2 ? Math.PI / 2 : 0)
      const row = Math.floor(i / columns)
      const count = Math.min(columns, n - columns * row)
      const col = (i % columns) - (count - 1) / 2
      const small = n <= 7
      const square = area === 'friends'
      const x = small
        ? (square ? 98 : 78) * Math.sin(angle)
        : square
          ? (col + (count % 2 ? 0.5 : 0)) * (204 / columns) + Math.sign(col || 1) * 28
          : col * (190 / columns)
      const y = small
        ? -(square ? 57 : 43) * Math.cos(angle)
        : (row - (rows - 1) / 2) * (125 / rows)
      const size = small
        ? square
          ? 44
          : 40
        : Math.min(38, (square ? 202 : 184) / columns, 118 / rows)
      result.push({ ...p, x: home.x + x, y: home.y + y, size })
    })
  }
  return result
}

// Keep the same five places at any attendance. Signs unfold a whole group;
// in the overview, keep the owner and any followed bot among the big icons.
// recent: a new arrival takes a slot instead of staying behind the first six.
export const groupLimit = 6
export function mapCrowd(
  people: Visitor[],
  open: Area | undefined,
  pinned: string[],
  recent = false,
) {
  const counts = new Map<Area, number>()
  const groups = new Map<Area, Visitor[]>()
  for (const p of people) {
    if (!groups.has(p.area)) groups.set(p.area, [])
    groups.get(p.area)!.push(p)
  }
  const shown: Visitor[] = []
  for (const [area, group] of groups) {
    counts.set(area, group.length)
    if (group.length <= groupLimit || area === open) shown.push(...group)
    else {
      const keep = group.filter((p) => pinned.includes(p.id))
      const rest = group.filter((p) => !pinned.includes(p.id))
      const slots = Math.max(0, groupLimit - keep.length)
      const pick = recent ? rest.slice(Math.max(0, rest.length - slots)) : rest.slice(0, slots)
      const ids = new Set([...keep, ...pick].map((p) => p.id))
      shown.push(...group.filter((p) => ids.has(p.id)))
    }
  }
  return {
    counts,
    bots: positionBots(shown),
    grouped: [...counts.values()].some((n) => n > groupLimit),
  }
}
