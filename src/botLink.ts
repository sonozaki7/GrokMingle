// Web and app formats from https://docs.grok.com/grok-bot/deep-links
export function botLaunchUrl(prompt: string, direct = false) {
  const base = direct ? 'grokbot://app/v1/prompt' : 'https://cursor.com/grok-bot/link/v1/prompt'
  return base + '?text=' + encodeURIComponent(prompt)
}

// A bot may put a short explanation or a Markdown fence around its answer.
export function parseIntro(text: string) {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new SyntaxError()
  const draft = JSON.parse(text.slice(start, end + 1))
  return { offer: draft.offer, ask: draft.ask, spark: draft.spark ?? '' }
}
