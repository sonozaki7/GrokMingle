// Pick once at entry so turning a phone sideways doesn't download the entire map twice.
const compact =
  window.matchMedia('(max-width: 900px)').matches || location.pathname.startsWith('/join')
export const townArt = (name: string) => (compact ? '/town/compact/' : '/town/') + name + '.webp'
