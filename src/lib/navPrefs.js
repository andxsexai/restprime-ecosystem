const KEY = 'restprime-nav-hidden-v1'

export const DEFAULT_HIDDEN = [
  'agent',
  'daily-desk',
  'news-feed',
  'posts-30',
  'calendar-year',
  'plan-30',
  'three-days',
  'rework',
]

export function loadHidden() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (Array.isArray(raw)) return raw.filter((id) => typeof id === 'string')
  } catch { /* память закрыта */ }
  return [...DEFAULT_HIDDEN]
}

export function saveHidden(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* память закрыта */ }
}
