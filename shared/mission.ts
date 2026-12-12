// Only the owner can apply this proposal. The return form cannot publish a card.
export type Mission = { goal: string; topics: string[]; note: string }
export type Extras = {
  mission?: Mission
  steering?: { until: number; draft?: Mission }
  afterparty?: {
    until: number
    introductions: {
      id: string
      alias: string
      kind: number
      area: import('./event').Area
      mineFirst: boolean
      lines: string[]
      invited: boolean
      received?: boolean
      meeting: string
      link?: string
    }[]
  }
}
