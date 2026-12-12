// Edit here to reuse the room for a different event. Restart after changes.
export const event = {
  name: 'Grok Bot Hackathon',
  place: 'Chiang Mai',
  town: 'GrokTown',
  prompt: 'What would you love to leave this hackathon with?',
  goals: ['A collaborator', 'Product feedback', 'New friends', 'A mentor', 'A project to join'],
  topics: [
    'AI agents',
    'Design',
    'Startups',
    'Coding',
    'Education',
    'Social impact',
    'Local life',
    'Creative tech',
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
  goal: string
  topics: string[]
  time: string
  mode: string
  link: string
  project: boolean
  projectHighlights: ProjectHighlights | null
}

export type Visitor = Pick<Card, 'alias' | 'kind'> & { id: string }
export type Member = Card & { id: string }
export type Capabilities = {
  exaConfigured: boolean
  elevenLabsConfigured: boolean
}

export type Room = {
  visitors: Visitor[]
  total: number
  me: Member | null
  others: (Member & { invited: boolean; meeting: string })[]
  paired: boolean
  firstDraft: Draft | null
  joinUrl: string
  publicBotUrl: string
  capabilities: Capabilities
}
