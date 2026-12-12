// Optional, pre-generated assets. A fresh clone works with no providers, files or keys.
const clips = import.meta.glob<string>('./ready/*.mp3', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
})
const briefs = import.meta.glob<string>('./ready/so.json', {
  eager: true,
  query: '?raw',
  import: 'default',
})
export const clip = (id: string) => clips['./ready/' + id + '.mp3']
export function approvedBrief(): string {
  try {
    const text = JSON.parse(briefs['./ready/so.json'] || '{}')?.summary
    return typeof text === 'string' && text.length <= 128 && !/https?:|www\.|@|[\r\n]/i.test(text)
      ? text.trim()
      : ''
  } catch {
    return ''
  }
}
