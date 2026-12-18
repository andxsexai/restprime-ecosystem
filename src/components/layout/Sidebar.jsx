import { useState } from 'react'
import { Briefcase, CalendarRange, Clapperboard, ClipboardCheck, Compass, FolderUp, Instagram, LayoutDashboard, Lightbulb, MessagesSquare, Newspaper, PartyPopper, PenLine, Plus, ScanText, Send, Settings2, ShieldCheck, Sparkles, X } from 'lucide-react'
import RouletteText from '../RouletteText.jsx'
import { BUILTIN_BOARDS } from '../../lib/boards.js'

export const NAV = [
  { id: 'overview', title: 'Сегодня', note: 'Пост этого дня', icon: LayoutDashboard },
  { id: 'plan-board', title: 'План', note: 'Календарь, дни и год', icon: CalendarRange },
  { id: 'ahead', title: '3 дня', note: 'Посты, рилсы и переработка', icon: Lightbulb },
  { id: 'check', title: 'Проверка', note: 'Агент по текстам', icon: ShieldCheck },
  { id: 'tg-channels', title: 'Каналы', note: 'Москва · Telegram', icon: Send },
  { id: 'posts-edit', title: 'Правка', note: 'Ручная доработка', icon: PenLine },
  { id: 'site-desk', title: 'Сайт', note: 'Тексты кабинета', icon: Settings2, developer: true },
  { id: 'reels-30', title: 'Reels', note: 'Сценарии по секундам', icon: Clapperboard },
  { id: 'themes-30', title: 'Темы', note: 'Форматы и реклама', icon: Compass },
  { id: 'events-30', title: 'Мероприятия', note: 'Уже в плане и в постах', icon: PartyPopper },
  { id: 'insta-analytics', title: 'Instagram', note: 'Профиль и разбор', icon: Instagram },
  { id: 'files-tg', title: 'Файлы', note: 'Документы', icon: FolderUp },
  { id: 'github-tz', title: 'Чат', note: 'Команда', icon: MessagesSquare },
  { id: 'calendar-year', title: 'Календарь', note: 'Отдельной кнопкой', icon: CalendarRange },
  { id: 'plan-30', title: 'Дни меню', note: 'Отдельной кнопкой', icon: CalendarRange },
  { id: 'agent', title: 'Агент дня', note: 'Пересборка вкладкой', icon: Sparkles },
  { id: 'daily-desk', title: 'Автомат дня', note: 'Пост, кадры, учёт', icon: ClipboardCheck },
  { id: 'news-feed', title: 'Лента', note: 'Оригинал и KEDR', icon: Newspaper },
  { id: 'posts-30', title: 'Посты', note: 'Короткий и широкий', icon: PenLine },
  { id: 'three-days', title: '3 дня отдельно', note: 'Без переработки', icon: Lightbulb },
  { id: 'rework', title: 'Переработка отдельно', note: 'Без трёх дней', icon: ScanText },
]

const TAB_ALIAS = {
  'calendar-year': 'plan-board',
  'plan-30': 'plan-board',
  'year-plan': 'plan-board',
  'three-days': 'ahead',
  rework: 'ahead',
}

export default function Sidebar({ tab, onTab, open, onClose, isDeveloper, boards, board, onBoard, onAddBoard, hidden, onToggleNav }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const list = [...BUILTIN_BOARDS, ...boards]
  const hiddenSet = new Set(hidden)
  const active = TAB_ALIAS[tab] || tab

  function addBoard(event) {
    event.preventDefault()
    const title = draft.trim()
    if (title.length < 2) return
    onAddBoard(title)
    setDraft('')
  }

  return (
    <>
      {open && <button type="button" aria-label="Закрыть меню" className="fixed inset-0 z-[70] bg-black/50 lg:hidden" onClick={onClose} />}
      <aside className={`fixed inset-y-0 left-0 z-[75] flex w-[248px] flex-col border-r border-[#C9A96A]/20 bg-[#0A0F0B]/95 px-3 py-4 backdrop-blur-md transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="mb-3 flex items-start justify-between px-2">
          <div>
            <p className="font-display text-3xl italic leading-none text-[#F4F0E6]">RESTPRIME</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-[#7A8580]">Дашборд ресторатора</p>
          </div>
          <button type="button" className="text-[#7A8580] lg:hidden" onClick={onClose} aria-label="Закрыть">
            <X size={18} />
          </button>
        </div>
        <div className="mb-3 flex gap-1 overflow-x-auto px-1 pb-1">
          {list.map((item) => (
            <button key={item.id} type="button" onClick={() => onBoard(item.id)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs ${board === item.id ? 'bg-[#C9A96A] font-semibold text-[#0A0F0B]' : 'border border-[#C9A96A]/30 text-[#C9A96A]'}`}>
              {item.id === 'b2b' ? 'B2B' : item.title}
            </button>
          ))}
        </div>
        {board === 'kedr' && (
          <nav aria-label="Разделы" className="flex-1 space-y-1 overflow-y-auto pr-1">
            {NAV.filter((item) => (!item.developer || isDeveloper) && (editing || !hiddenSet.has(item.id))).map((item) => {
              const Icon = item.icon
              const on = active === item.id
              return (
                <div key={item.id} className="flex items-center gap-1">
                  {editing && isDeveloper && (
                    <button type="button" onClick={() => onToggleNav(item.id)} className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs ${hiddenSet.has(item.id) ? 'border border-white/20 text-[#7A8580]' : 'bg-[#C6FF5E] text-[#0A0F0B]'}`} aria-label={hiddenSet.has(item.id) ? 'Показать кнопку' : 'Спрятать кнопку'}>
                      {hiddenSet.has(item.id) ? '—' : '●'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => { onTab(item.id); onClose() }}
                    className={`group flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-3 py-2 text-left ${on ? 'bg-[#C9A96A]/15 text-[#C9A96A]' : 'text-[#F4F0E6]/80 hover:bg-white/5'} ${hiddenSet.has(item.id) ? 'opacity-50' : ''}`}
                  >
                    <Icon size={16} />
                    <span className="min-w-0 flex-1">
                      <RouletteText className="text-sm font-medium">{item.title}</RouletteText>
                      <RouletteText className="text-[10px] text-[#7A8580]">{item.note}</RouletteText>
                    </span>
                  </button>
                </div>
              )
            })}
          </nav>
        )}
        {board !== 'kedr' && (
          <div className="flex-1 px-2">
            <p className="flex items-center gap-2 text-sm text-[#C9A96A]"><Briefcase size={16} /> {list.find((item) => item.id === board)?.title || 'Дашборд'}</p>
            <p className="mt-2 text-xs leading-relaxed text-[#7A8580]">{list.find((item) => item.id === board)?.note}</p>
          </div>
        )}
        {isDeveloper && board === 'kedr' && (
          <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
            <button type="button" onClick={() => setEditing((value) => !value)} className="w-full rounded-xl border border-[#C9A96A]/30 px-3 py-2 text-left text-xs text-[#C9A96A]">
              {editing ? 'Закрыть кнопки' : 'Кнопки: убрать или вернуть'}
            </button>
            <form onSubmit={addBoard} className="flex gap-1">
              <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Новый дашборд" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-transparent px-2 py-2 text-xs text-[#F4F0E6] outline-none" />
              <button type="submit" className="grid h-8 w-8 place-items-center rounded-xl bg-[#C9A96A] text-[#0A0F0B]" aria-label="Добавить дашборд"><Plus size={14} /></button>
            </form>
          </div>
        )}
      </aside>
    </>
  )
}
