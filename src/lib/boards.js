const KEY = 'restprime-boards-v1'

export const BUILTIN_BOARDS = [
  { id: 'kedr', title: 'KEDR', note: 'Контент зала', builtin: true },
  { id: 'b2b', title: 'B2B', note: 'Выезды, корпоративы, доставка', builtin: true },
]

export function loadBoards() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw
      .filter((item) => item && typeof item.id === 'string' && typeof item.title === 'string')
      .map((item) => ({ id: item.id, title: item.title.slice(0, 40), note: String(item.note || '').slice(0, 80) }))
  } catch {
    return []
  }
}

export function saveBoards(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)) } catch { /* память закрыта */ }
}

export function boardId() {
  return `board-${Date.now().toString(36)}`
}
