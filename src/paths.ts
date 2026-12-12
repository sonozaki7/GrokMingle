export const testing = /^\/test(?:\/|$)/.test(location.pathname)
export const base = testing ? '/test' : ''
export const page = location.pathname.slice(base.length) || '/'
export const storageKey = testing ? 'mingle-rehearsal-session' : 'mingle-session'
