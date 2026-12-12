// Edit here to reuse the room for a different event. Restart after changes.
export const event = {
  name: 'Grok Bot Hackathon',
  place: 'Chiang Mai',
  town: 'GrokTown',
  prompt: 'What would you love to leave this hackathon with?',
  goals: [
    'A collaborator',
    'Product feedback',
    'New friends',
    'A mentor',
    'A project to join',
    'A travel buddy',
    'A hobby partner',
    'A business connection',
  ],
  topics: [
    'AI agents',
    'Design',
    'Startups',
    'Coding',
    'Education',
    'Social impact',
    'Local life',
    'Creative tech',
    'Hiking',
    'Food trips',
    'Slow travel',
    'Photography',
    'Music',
    'Sports',
  ],
  times: ['During the break', 'After the pitches', 'Later this week', 'Flexible'],
  modes: ['Text first', 'Meet in person', 'Video call', 'Either text or in person'],
  bots: [
    'Blue circle',
    'Orange bean',
    'Mint square',
    'Red pill',
    'Pink triangle',
    'Lilac hexagon',
    'Amber cloud',
    'Cocoa drop',
  ],
} as const

export type Area = 'friends' | 'builders' | 'business' | 'travel' | 'hobbies'
export const areas: Record<Area, string> = {
  friends: 'Friends',
  builders: 'Builders',
  business: 'Business',
  travel: 'Travel',
  hobbies: 'Hobbies',
}

// Use only the choices the owner made, not private free text or inferred traits.
const routes: Record<(typeof event.goals)[number], Area[]> = {
  'A collaborator': ['builders', 'business'],
  'Product feedback': ['business', 'builders'],
  'New friends': ['friends', 'hobbies'],
  'A mentor': ['business', 'builders'],
  'A project to join': ['builders', 'friends'],
  'A travel buddy': ['travel', 'friends'],
  'A hobby partner': ['hobbies', 'friends'],
  'A business connection': ['business', 'builders'],
}
const interests: Record<(typeof event.topics)[number], Area> = {
  'AI agents': 'builders',
  Design: 'builders',
  Startups: 'business',
  Coding: 'builders',
  Education: 'business',
  'Social impact': 'friends',
  'Local life': 'friends',
  'Creative tech': 'hobbies',
  Hiking: 'travel',
  'Food trips': 'travel',
  'Slow travel': 'travel',
  Photography: 'hobbies',
  Music: 'hobbies',
  Sports: 'hobbies',
}

export function suggestRoute(goal: string, topics: string[]): Area[] {
  const choice = event.goals.find((g) => g === goal)
  const [first, fallback] = choice ? routes[choice] : routes['New friends']
  const chosen = event.topics.filter((t) => topics.includes(t)).map((t) => interests[t])
  return Array.from(new Set([first, ...chosen, fallback])).slice(0, 3)
}

export type Audience = 'private' | 'mutual' | 'members'
export type Sharing = Record<
  'goal' | 'topics' | 'area' | 'offer' | 'ask' | 'spark' | 'time' | 'mode',
  Audience
> & { link: 'private' | 'mutual' }
export const defaultSharing: Sharing = {
  goal: 'members',
  topics: 'members',
  area: 'mutual',
  offer: 'mutual',
  ask: 'mutual',
  spark: 'private',
  time: 'mutual',
  mode: 'mutual',
  link: 'mutual',
}

export type SocialPlatform = 'linkedin' | 'x' | 'instagram' | 'web'

export interface ProfileSource {
  platform: SocialPlatform
  url: string
  matched: boolean
}

export interface ProjectHighlights {
  title: string
  facts: string[]
  sourceUrl: string
  sources?: ProfileSource[]
  conversationStarter: string
  fetchedAt: number
}

export interface Draft {
  offer: string
  ask: string
  spark: string
}

export interface Card extends Draft {
  alias: string
  kind: number
  area: Area
  goal: string
  topics: string[]
  time: string
  mode: string
  link: string
  project: boolean
  showName: boolean
  route: Area[]
  roam: boolean
  sharing: Sharing
  projectHighlights?: ProjectHighlights | null
}

export type VisibleCard = Pick<Card, 'alias' | 'kind'> &
  Partial<Pick<Card, keyof Sharing | 'projectHighlights'>>

// Allow-list these fields on the server, and use the same policy for signup previews.
// Never spread a stored card: a new field must stay private until deliberately included.
export function visibleCard(c: Card, mutual: boolean): VisibleCard {
  const out: VisibleCard = { alias: c.alias, kind: c.kind }
  for (const field of Object.keys(defaultSharing) as (keyof Sharing)[]) {
    const permission = c.sharing[field]
    if (permission === 'members' || (permission === 'mutual' && mutual))
      Object.assign(out, { [field]: c[field] })
  }
  if (mutual && c.sharing.link === 'mutual' && c.projectHighlights) {
    out.projectHighlights = c.projectHighlights
  }
  return out
}

export type Visitor = Pick<Card, 'alias' | 'kind' | 'area'> & { id: string }
export type Member = Card & { id: string; mapId: string }
export type Capabilities = {
  exaConfigured: boolean
  elevenLabsConfigured: boolean
}
export type Room = import('./mission').Extras & {
  visitors: Visitor[]
  total: number
  lanterns?: number
  live?: import('./pulse').LiveRoom
  chats?: number
  chatEnabled?: boolean
  autoChat?: boolean
  hasSelfie?: boolean
  encounter?: string
  me: Member | null
  others: (VisibleCard & { id: string; invited: boolean; received?: boolean; meeting: string })[]
  paired: boolean
  firstDraft: Draft | null
  joinUrl: string
  publicBotUrl: string
  capabilities?: Capabilities
}
