import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { Sparkles, X } from 'lucide-react'
import { contentPlan } from './data/contentPlan.js'
import { newsFeed } from './data/news.js'
import { FLAGSHIP } from './data/place.js'
import { starterChat, starterFiles, starterTelegram, videoPresets } from './data/suite.js'
import { motion } from 'framer-motion'
import Sidebar, { NAV } from './components/layout/Sidebar.jsx'
import AssistantDock from './components/AssistantDock.jsx'
import PlanBoard from './pages/PlanBoard.jsx'
import AheadBoard from './pages/AheadBoard.jsx'
import YearPlan from './pages/YearPlan.jsx'
import B2bDesk from './pages/B2bDesk.jsx'
import BoardShell from './pages/BoardShell.jsx'
import { loadHidden, saveHidden } from './lib/navPrefs.js'
import { boardId, loadBoards, saveBoards } from './lib/boards.js'
import TopBar from './components/layout/TopBar.jsx'
import Dashboard from './pages/Dashboard.jsx'
import AIAgent from './pages/AIAgent.jsx'
import ReleaseCorner from './components/ReleaseCorner.jsx'
import AccessModal from './components/AccessModal.jsx'
import DeveloperDesk from './components/DeveloperDesk.jsx'
import { improveReel, shownPost, wideFromDay, wordCount, writeFromNews, writeLikeChannel } from './lib/compose.js'
import telegramFeed from './data/telegramFeed.json'
import { applyTrend, nextTrend, trendBoards, trends } from './data/trends.js'
import { dateForDay, formatLong, isoDate, moscowToday, planDayForDate } from './lib/planDates.js'
import { adaptSourceToToday, dayOnDate } from './lib/generateContent.js'
import { autoPlan, findRepeats } from './lib/autoPlan.js'
import { readSignals } from './lib/signals.js'
import { buildReworkPack } from './lib/rework.js'
import PostWorkshop from './pages/PostWorkshop.jsx'
import ReviewSheet from './components/ReviewSheet.jsx'
import { copyText } from './lib/clipboard.js'
import { EVENT_FORMATS, EVENT_GROUPS, THEME_SOURCES } from './data/eventFormats.js'
import { packEvent } from './lib/eventDay.js'
import { rebuildReel } from './lib/rebuild.js'
import { applyOccupancy, occupancyForDay } from './data/november2026.js'
import { addChannel, hiddenDefaults, liveChannels, normalizePrefs, removeChannel, restoreAll, restoreChannel } from './lib/channelCatalog.js'
import { REEL_BANK } from './data/reelBank.js'
import { RELAY_TEST, announceDecision, announceRecovery, announceSignup, pollRelay, pollTeam, publishTeam, resendSignup, sendTeam } from './lib/relay.js'
import TaskDesk, { taskStamp } from './components/TaskDesk.jsx'
import NotesDesk from './components/NotesDesk.jsx'
import TrashDesk, { trashCount } from './components/TrashDesk.jsx'
import { GROUP_LIMIT, PERSONAL_LIMIT, authorName, canEditNote, claimGuestNotes, isTrashed, livingNotes, livingOf, moveToTrash, noteStamp, ownerKey, takeFromTrash, upsertNote } from './lib/notes.js'
import { absorbDayPatches, absorbDesk, collectDesk, emptyPurged, packDays, packDesk, pushDeskSnapshot, rememberPurged, sameList } from './lib/deskSync.js'
import { mergeVault, pullTeamVault, seedTeamVault } from './lib/teamVault.js'
import { applyStaff, loadAccess, saveAccess } from './lib/access.js'
import { ADMIN_EMAIL, ROLES, SIGNUP_ROLES, hashPassword, normalizePhrase, roleLabel } from './lib/auth.js'
import {
  DayModalBody, FilesView, InstaView, PlanView, PostsView, ReelsView, TeamView, ThemesView,
} from './components/Modules.jsx'
import Button3D from './components/ui/Button3D.jsx'
import Modal from './components/ui/Modal.jsx'

const YearCalendar = lazy(() => import('./pages/Calendar.jsx'))
const CheckDesk = lazy(() => import('./pages/CheckDesk.jsx'))
const EventsDesk = lazy(() => import('./pages/EventsDesk.jsx'))
const ChannelDesk = lazy(() => import('./components/ChannelDesk.jsx').catch((error) => ({
  default: () => (
    <p className="rounded-[28px] border border-white/10 bg-card p-6 text-sm text-[#C9A96A]">
      Раздел каналов не загрузился: {String(error?.message || error)}
    </p>
  ),
})))
const TrendFeed = lazy(() => import('./components/TrendFeed.jsx'))
const SiteDesk = lazy(() => import('./pages/SiteDesk.jsx'))
const ThreeDaysDesk = lazy(() => import('./pages/ThreeDaysDesk.jsx'))
const ReworkDesk = lazy(() => import('./pages/ReworkDesk.jsx'))
const DailyDesk = lazy(() => import('./pages/DailyDesk.jsx'))

const KEY = 'restprime-cabinet-v3'
const PLAN_EDITION = 'moscow-days'

function seedNovember(days) {
  return applyOccupancy(days).map((day) => {
    if (day.occupancy?.status !== 'event' || !day.event) return day
    if (day.reelHook && day.event.id && String(day.reelScript || '').includes(day.event.title)) return day
    return { ...day, ...rebuildReel(day) }
  })
}

function hydrateDays(savedDays) {
  const byId = new Map((savedDays || []).map((day) => [day.day, day]))
  return contentPlan.map((fresh) => {
    const prev = byId.get(fresh.day)
    if (!prev) return { ...fresh }
    if (prev.manual) {
      return { ...fresh, ...prev, occupancy: undefined, event: undefined }
    }
    return {
      ...fresh,
      status: prev.status || fresh.status,
      decidedBy: prev.decidedBy,
      decidedRole: prev.decidedRole,
      decidedAt: prev.decidedAt,
      extensions: prev.extensions,
      format: prev.format || fresh.format,
      variant: prev.variant,
      auto: prev.auto,
    }
  })
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (!saved?.days?.length || saved.days[0]?.day !== 1) return null
    const okEdition = saved.edition === 'readable' || saved.edition === 'bento' || saved.edition === PLAN_EDITION
    const opening = String(saved.days[0]?.postText || '')
    if (!okEdition && !opening.startsWith('До Зайцево') && !opening.startsWith('После МКАД')) return null
    return { ...saved, days: hydrateDays(saved.days), edition: PLAN_EDITION }
  } catch {
    return null
  }
}

function bootCabinet() {
  const saved = loadState()
  const vault = RELAY_TEST ? { tasks: [], notes: [], taskLog: [], days: [], purged: emptyPurged() } : seedTeamVault()
  const days = seedNovember(absorbDayPatches(saved?.days || contentPlan, vault.days))
  const desk = mergeVault({
    tasks: saved?.tasks || [],
    notes: saved?.notes || [],
    taskLog: saved?.taskLog || [],
    purged: saved?.purged || emptyPurged(),
    days,
    owner: 'guest',
  }, vault)
  return {
    saved,
    days: desk.days?.length ? seedNovember(desk.days) : days,
    tasks: desk.tasks || [],
    notes: desk.notes || [],
    taskLog: desk.taskLog || [],
    purged: desk.purged || emptyPurged(),
  }
}

const MENU_FILE = starterFiles[0]

function feedLabel(iso) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'последней сборки'
  const time = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', hour: '2-digit', minute: '2-digit' }).format(date)
  const [year, month, day] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Moscow' }).format(date).split('-').map(Number)
  return `${formatLong(new Date(year, month - 1, day))}, ${time}`
}
const REEL_SOURCE_IDS = ['viterno', 'aubrium', 'velocity', 'metaroots', 'foodinstitute', 'nra-hot', 'nrn-scrolls', 'sevenrooms', 'kedr-site']

function cabinetFiles(saved) {
  const own = (saved?.files || []).filter((file) => file?.url && file.url !== MENU_FILE.url && !/фудкост|редполитика|основное_меню|винная/i.test(file.name || ''))
  return [MENU_FILE, ...own]
}

function initialChat(saved) {
  const raw = saved?.chat
  if (!raw?.length || raw.some((item) => item.sender === 'Бренд-Шеф')) return starterChat
  return raw
}

function chatStamp() {
  return new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date()).replace(/[\s\u202f\u00a0]+/g, ' ')
}

function stamp() {
  return new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

function uid() {
  return Math.random().toString(36).slice(2, 10)
}

function touch(task) {
  return { ...task, touchMs: Date.now() }
}

function ProfileEditor({ session, onSave }) {
  const [name, setName] = useState(session.name || '')
  const [role, setRole] = useState(session.role || 'director')
  const choices = session.email === ADMIN_EMAIL ? ROLES : SIGNUP_ROLES
  return (
    <form className="mt-4 space-y-3" onSubmit={(event) => { event.preventDefault(); onSave({ name, role }) }}>
      <label className="block text-sm text-ink">
        Имя в кабинете
        <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} required className="mt-2 w-full rounded-2xl border border-white/15 bg-card px-4 py-3 text-sm text-ink outline-none focus:border-[#C9A96A]" />
      </label>
      <div>
        <p className="text-sm text-ink">Роль</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {choices.map((item) => (
            <button key={item.id} type="button" onClick={() => setRole(item.id)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${role === item.id ? 'bg-[#C9A96A] text-[#0A0F0B]' : 'border border-[#C9A96A]/35 text-[#F4F0E6]'}`}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <Button3D type="submit" className="w-full">Сохранить профиль</Button3D>
    </form>
  )
}

export default function App() {
  const boot = useMemo(bootCabinet, [])
  const saved = boot.saved
  const [clock, setClock] = useState(() => moscowToday())
  const todayNumber = planDayForDate(clock)
  const [tab, setTab] = useState('overview')
  const [navOpen, setNavOpen] = useState(false)
  const [days, setDays] = useState(boot.days)
  const [focus, setFocus] = useState(() => planDayForDate(moscowToday()) || saved?.focus || 1)
  const [goalOpen, setGoalOpen] = useState(false)
  const [goalSource, setGoalSource] = useState(null)
  const [reviewDay, setReviewDay] = useState(null)
  const [extraReels, setExtraReels] = useState(saved?.extraReels || [])
  const [tasks, setTasks] = useState(boot.tasks)
  const [taskLog, setTaskLog] = useState(boot.taskLog)
  const [tasksOpen, setTasksOpen] = useState(false)
  const [notes, setNotes] = useState(boot.notes)
  const [purged, setPurged] = useState(() => ({
    tasks: Array.isArray(boot.purged?.tasks) ? boot.purged.tasks : [],
    notes: Array.isArray(boot.purged?.notes) ? boot.purged.notes : [],
  }))
  const [notesOpen, setNotesOpen] = useState(false)
  const [noteFocus, setNoteFocus] = useState('')
  const [trashOpen, setTrashOpen] = useState(false)
  const [channelPrefs, setChannelPrefs] = useState(() => normalizePrefs(saved?.channelPrefs))
  const [autoFeedAt, setAutoFeedAt] = useState(saved?.autoFeedAt || '')
  const [reworkPack, setReworkPack] = useState(saved?.reworkPack || null)
  const [reworkFocus, setReworkFocus] = useState('')
  const [bannerHidden, setBannerHidden] = useState(() => {
    try { return sessionStorage.getItem('restprime-banner') === 'hidden' } catch { return false }
  })
  const [relayState, setRelayState] = useState('')
  const relaySeen = useRef(new Set())
  const [teamState, setTeamState] = useState('')
  const teamSeen = useRef(new Set())
  const deskReady = useRef(false)
  const deskPushTimer = useRef(0)
  const deskLastSent = useRef('')
  const deskNotice = useRef(false)
  const deskLocal = useRef({ tasks: [], taskLog: [], notes: [], purged: emptyPurged() })
  const sessionRef = useRef(null)
  const canActRef = useRef(false)
  const syncTeamRef = useRef(async () => {})
  const vaultPullAt = useRef(0)
  const teamCursor = useRef('all')
  const tabRef = useRef('overview')
  const undoRef = useRef([])
  const [undoCount, setUndoCount] = useState(0)
  const [siteNotes, setSiteNotes] = useState(saved?.siteNotes || '')
  const [status, setStatus] = useState('all')
  const [pillar, setPillar] = useState('all')
  const [files, setFiles] = useState(() => cabinetFiles(saved))
  const [telegram, setTelegram] = useState(saved?.telegram || starterTelegram)
  const [chat, setChat] = useState(() => initialChat(saved))
  const news = newsFeed
  const [projectDraft, setProjectDraft] = useState({ title: '', channel: 'Съёмка', note: '' })
  const [access, setAccess] = useState(loadAccess)
  const [board, setBoard] = useState('kedr')
  const [extraBoards, setExtraBoards] = useState(loadBoards)
  const [hiddenNav, setHiddenNav] = useState(loadHidden)
  const [planMode, setPlanMode] = useState('days')
  const [aheadMode, setAheadMode] = useState('three')
  const [authMode, setAuthMode] = useState(null)
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [deskOpen, setDeskOpen] = useState(false)
  const [modal, setModal] = useState(null)
  const [toast, setToast] = useState('')
  const [url, setUrl] = useState(videoPresets[0].url)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(videoPresets[0])
  const [auditUrl, setAuditUrl] = useState('https://kedr-res.ru/')
  const [auditResult, setAuditResult] = useState('')
  const [auditBusy, setAuditBusy] = useState(false)
  const [phraseDraft, setPhraseDraft] = useState('')

  const day = days.find((item) => item.day === focus) || days[0]
  const session = access.users.find((user) => user.email === access.sessionEmail) || null
  const canAct = session?.status === 'active'
  sessionRef.current = session
  canActRef.current = canAct
  deskLocal.current = { tasks, taskLog, notes, purged, days }
  const isDeveloper = canAct && (session?.role === 'developer' || session?.email === ADMIN_EMAIL)
  const pending = access.users.filter((user) => user.status === 'pending')
  const members = access.users.filter((user) => user.status === 'active')
  const approved = days.filter((item) => item.status === 'approved' || item.status === 'agreed')
  const recentNews = useMemo(() => {
    const limit = isoDate(clock)
    const ahead = new Date(clock)
    ahead.setFullYear(ahead.getFullYear() + 1)
    const cap = isoDate(ahead)
    return news.filter((item) => item.iso && (item.horizon ? item.iso <= cap : item.iso <= limit)).sort((a, b) => (a.horizon === b.horizon ? b.iso.localeCompare(a.iso) : a.horizon ? -1 : 1))
  }, [news, clock])
  const todayDay = dayOnDate(days, clock) || days[0]
  const todayLabel = formatLong(clock)
  const channels = useMemo(() => liveChannels(channelPrefs), [channelPrefs])
  const hiddenChannels = useMemo(() => hiddenDefaults(channelPrefs), [channelPrefs])
  const signals = useMemo(() => readSignals(telegramFeed, recentNews.slice(0, 20)), [recentNews])
  const repeats = useMemo(() => findRepeats(days), [days])

  useEffect(() => {
    try {
      const storedFiles = files.map((file) => (String(file.url || '').startsWith('blob:') ? { ...file, url: '' } : file))
      localStorage.setItem(KEY, JSON.stringify({ edition: PLAN_EDITION, days, focus, files: storedFiles, telegram, chat, siteNotes, extraReels, tasks, taskLog, notes, purged, channelPrefs, autoFeedAt, reworkPack }))
    } catch {
      /* браузер закрыл память: кабинет остаётся только на этот заход */
    }
  }, [days, focus, files, telegram, chat, siteNotes, extraReels, tasks, taskLog, notes, purged, channelPrefs, autoFeedAt, reworkPack])

  useEffect(() => {
    if (!signals.fetchedAt) return
    setReworkPack((current) => {
      const channelKey = channels.map((item) => item.id).join(',')
      const pack = { ...buildReworkPack({ feed: telegramFeed, news: recentNews.slice(0, 12), days, fromDay: (todayNumber || 0) + 1, channels }), channelKey }
      if (current?.fetchedAt === pack.fetchedAt && current.channelKey === channelKey) return current
      return pack
    })
  }, [signals.fetchedAt, todayNumber, channels])

  useEffect(() => {
    if (!signals.fetchedAt || autoFeedAt === signals.fetchedAt) return
    const result = autoPlan(days, { signals, fromDay: (todayNumber || 0) + 1 })
    setAutoFeedAt(signals.fetchedAt)
    const packCount = reworkPack?.items?.length || 0
    if (!result.changed.length) {
      notify(`Агент обновил подборку: лента от ${feedLabel(signals.fetchedAt)}, ${packCount} переработок во вкладке «Переработка».`)
      return
    }
    remember({ kind: 'days', items: days })
    setDays(result.days)
    notify(`Автоплан: лента от ${feedLabel(signals.fetchedAt)}, пересобрано дней: ${result.changed.length}. Подборка из ${packCount} постов — во вкладке «Переработка».`)
  }, [signals, autoFeedAt])

  useEffect(() => {
    const watching = isDeveloper || access.users.some((user) => user.status === 'pending' && user.passwordHash)
    if (!watching) return undefined
    let alive = true
    const run = () => { syncRelay().catch(() => alive && setRelayState('offline')) }
    run()
    const timer = setInterval(run, isDeveloper ? 20000 : 30000)
    const onFocus = () => { if (document.visibilityState === 'visible') run() }
    document.addEventListener('visibilitychange', onFocus)
    return () => {
      alive = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onFocus)
    }
  }, [isDeveloper, access.users.length, pending.length])

  useEffect(() => { tabRef.current = tab }, [tab])

  useEffect(() => {
    let alive = true
    const run = () => {
      syncTeamRef.current().then(() => alive && setTeamState('online')).catch(() => alive && setTeamState('offline'))
    }
    run()
    const timer = setInterval(run, 20000)
    window.addEventListener('focus', run)
    window.addEventListener('online', run)
    window.addEventListener('pageshow', run)
    document.addEventListener('visibilitychange', run)
    return () => {
      alive = false
      clearInterval(timer)
      window.removeEventListener('focus', run)
      window.removeEventListener('online', run)
      window.removeEventListener('pageshow', run)
      document.removeEventListener('visibilitychange', run)
    }
  }, [session?.email])

  useEffect(() => {
    if (!session?.email) return undefined
    setNotes((current) => {
      const next = claimGuestNotes(current, session.email)
      return sameList(current, next) ? current : next
    })
    deskLastSent.current = ''
    const beat = () => { flushDesk().catch(() => setTeamState('offline')) }
    const timer = setInterval(beat, 2 * 60 * 1000)
    const kick = () => beat()
    window.addEventListener('focus', kick)
    document.addEventListener('visibilitychange', kick)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', kick)
      document.removeEventListener('visibilitychange', kick)
    }
  }, [session?.email])

  useEffect(() => {
    const timer = setInterval(() => setClock(moscowToday()), 30000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    setAccess((current) => applyStaff(current))
  }, [])

  useEffect(() => { saveAccess(access) }, [access])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(''), 8000)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') {
        setModal(null)
        setAuthMode(null)
        setDeskOpen(false)
        setTasksOpen(false)
        setNotesOpen(false)
        setTrashOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function notify(message) { setToast(message) }

  function remember(entry) {
    if (!entry) return
    const snap = entry.kind ? entry : { kind: 'day', item: entry }
    undoRef.current = [...undoRef.current.slice(-19), JSON.parse(JSON.stringify(snap))]
    setUndoCount(undoRef.current.length)
  }

  function undoLast() {
    const last = undoRef.current.pop()
    setUndoCount(undoRef.current.length)
    if (!last) {
      notify('Убирать нечего: действий ещё не было.')
      return
    }
    if (last.kind === 'days') {
      setDays(last.items)
      notify('Убрано. План вернулся к виду до этого действия.')
      return
    }
    if (last.kind === 'reels') {
      setExtraReels(last.items)
      notify('Убрано. Новый рилс снят со списка.')
      return
    }
    const item = last.item
    setDays((current) => current.map((entry) => (entry.day === item.day ? item : entry)))
    setFocus(item.day)
    notify(`Убрано. Вернулось ${formatLong(dateForDay(item.day))} · «${item.title}».`)
  }

  function requireAct() {
    if (canAct) return true
    notify(session ? 'Кнопки откроются после подтверждения разработчиком.' : 'Сначала войдите. Пока доступен только просмотр.')
    if (!session) {
      setAuthError('')
      setAuthMode('login')
    }
    return false
  }

  function patchDay(dayNumber, patch) {
    setDays((current) => current.map((item) => (item.day === dayNumber ? { ...item, ...patch } : item)))
  }

  function pushMessage(text, attachment) {
    const message = {
      id: uid(),
      sender: session?.name || 'Команда',
      role: roleLabel(session?.role),
      time: chatStamp(),
      text,
      badge: roleLabel(session?.role),
      from: session?.email || '',
      attachment,
    }
    setChat((current) => [...current, message])
    if (canAct) sendTeam({ type: 'chat', message }).then(() => setTeamState('online')).catch(() => setTeamState('offline'))
  }

  function shareTask(op, task, log) {
    if (!canAct) return
    sendTeam({ type: 'task', op, task, log: log ? { id: uid(), at: taskStamp(), text: log } : null }).catch(() => setTeamState('offline'))
    queueDeskPush()
  }

  function shareNote(op, note) {
    if (note.scope === 'group') {
      if (!canAct || note.sync === false) return
    } else if (!session?.email || note.owner !== session.email) {
      return
    }
    sendTeam({ type: 'note', op, note }).then(() => setTeamState('online')).catch(() => setTeamState('offline'))
    queueDeskPush()
  }

  function queueDeskPush() {
    if (!sessionRef.current) return
    window.clearTimeout(deskPushTimer.current)
    deskPushTimer.current = window.setTimeout(() => { flushDesk().catch(() => setTeamState('offline')) }, 1200)
  }

  async function flushDesk(force = false) {
    const person = sessionRef.current
    if (!person || !deskReady.current) return
    const snap = packDesk({ ...deskLocal.current, email: person.email })
    const hasItems = (snap.tasks || []).length + (snap.notes || []).length
    if (!hasItems && !deskLastSent.current) return
    const bodyKey = JSON.stringify({ tasks: snap.tasks, notes: snap.notes, log: snap.taskLog, purged: snap.purged })
    if (!force && bodyKey === deskLastSent.current) return
    await pushDeskSnapshot(publishTeam, snap)
    deskLastSent.current = bodyKey
    setTeamState('online')
  }

  function saveNote(note) {
    if (isTrashed(note)) {
      notify('Сначала верните заметку из корзины.')
      return
    }
    const owner = ownerKey(session)
    if (note.scope === 'personal' && note.owner !== owner) {
      notify('Чужую личную заметку не трогаем.')
      return
    }
    if (note.scope === 'group' && !canAct) {
      notify(session ? 'Общие заметки откроются после подтверждения.' : 'Общие заметки — после входа. Личные можно писать сразу.')
      if (!session) {
        setAuthError('')
        setAuthMode('login')
      }
      return
    }
    const next = {
      ...note,
      title: String(note.title || '').trim().slice(0, 120),
      body: String(note.body || '').slice(0, note.scope === 'group' ? GROUP_LIMIT : PERSONAL_LIMIT),
      by: note.by || authorName(session),
      from: note.scope === 'group' ? (session?.email || note.from) : owner,
      owner: note.scope === 'personal' ? owner : (note.owner || 'team'),
      sync: note.scope === 'group' && String(note.body || '').length <= GROUP_LIMIT,
    }
    setNotes((current) => upsertNote(current, next))
    shareNote('upsert', next)
    if (note.scope === 'group' && !next.sync) notify('Общая заметка длиннее канала команды — остаётся на этом устройстве.')
  }

  function removeNote(id) {
    const note = notes.find((item) => item.id === id)
    if (!note || isTrashed(note)) return
    if (!canEditNote(note, session, canAct)) {
      notify(note.scope === 'group' ? 'Общую заметку меняет подтверждённая команда.' : 'Это не ваша личная заметка.')
      return
    }
    const stamp = noteStamp()
    const next = { ...moveToTrash(note, authorName(session), stamp), updatedAt: stamp, updatedMs: Date.now() }
    setNotes((current) => current.map((item) => (item.id === id ? next : item)))
    shareNote('upsert', next)
    notify('Заметка в корзине. Можно вернуть.')
  }

  function restoreNote(id) {
    const note = notes.find((item) => item.id === id)
    if (!note || !isTrashed(note)) return
    if (!canEditNote(note, session, canAct)) {
      notify(note.scope === 'group' ? 'Общую заметку меняет подтверждённая команда.' : 'Это не ваша личная заметка.')
      return
    }
    const next = { ...takeFromTrash(note), updatedAt: noteStamp(), updatedMs: Date.now() }
    setNotes((current) => current.map((item) => (item.id === id ? next : item)))
    shareNote('upsert', next)
    notify('Заметка вернулась.')
  }

  function purgeNote(id) {
    const note = notes.find((item) => item.id === id)
    if (!note) return
    if (!canEditNote(note, session, canAct)) {
      notify(note.scope === 'group' ? 'Общую заметку меняет подтверждённая команда.' : 'Это не ваша личная заметка.')
      return
    }
    if (!window.confirm('Удалить заметку навсегда? Вернуть будет нельзя.')) return
    setPurged((current) => rememberPurged(current, 'notes', [id]))
    setNotes((current) => current.filter((item) => item.id !== id))
    shareNote('remove', note)
    notify('Заметка удалена навсегда.')
  }

  function noteToTask(note) {
    if (!requireAct()) return
    if (isTrashed(note)) {
      notify('Сначала верните заметку из корзины.')
      return
    }
    addTask({
      title: note.title || previewFromNote(note),
      assignee: session.role && session.role !== 'developer' ? `role:${session.role}` : 'role:director',
      due: isoDate(clock),
      day: note.day || null,
    })
    notify(`Задача из заметки: «${note.title}».`)
  }

  function previewFromNote(note) {
    return String(note.body || '').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Заметка'
  }

  function openNotesWindow(id = '') {
    setDeskOpen(false)
    setTasksOpen(false)
    setTrashOpen(false)
    setNoteFocus(id || '')
    setNotesOpen(true)
  }

  function openTrashWindow() {
    setDeskOpen(false)
    setTasksOpen(false)
    setNotesOpen(false)
    setTrashOpen(true)
  }

  function absorbRemoteSignups(list) {
    const incoming = []
    setAccess((current) => {
      const known = new Set(current.users.map((user) => user.email))
      incoming.length = 0
      for (const event of list || []) {
        const email = String(event.email || '').trim().toLowerCase()
        if (!email || known.has(email)) continue
        incoming.push({
          id: event.id || uid(),
          name: event.name || 'Сотрудник',
          email,
          role: event.role || 'director',
          status: event.status === 'rejected' ? 'rejected' : 'pending',
          at: event.at || stamp(),
          remote: true,
        })
        known.add(email)
      }
      if (!incoming.length) return current
      return {
        ...current,
        users: [...current.users, ...incoming],
        notices: [...incoming.map((item) => ({ id: uid(), text: `${item.name} (${roleLabel(item.role)}) зарегистрировался: ${item.email}`, at: stamp() })), ...current.notices],
      }
    })
    return incoming
  }

  async function syncTeam() {
    const person = sessionRef.current
    const acting = canActRef.current
    const events = await pollTeam(teamCursor.current)
    if (events.length) {
      const last = events[events.length - 1]
      if (last.relayId) teamCursor.current = last.relayId
    }
    const fresh = events.filter((event) => !teamSeen.current.has(event.relayId))
    fresh.forEach((event) => teamSeen.current.add(event.relayId))
    const owner = ownerKey(person)
    const had = deskLocal.current.tasks.length + deskLocal.current.notes.filter((note) => note.scope === 'group' || note.owner === owner).length
    let next = {
      ...deskLocal.current,
      tasks: [...deskLocal.current.tasks],
      taskLog: [...deskLocal.current.taskLog],
      notes: [...deskLocal.current.notes],
      days: [...(deskLocal.current.days || [])],
      purged: { ...deskLocal.current.purged, tasks: [...(deskLocal.current.purged.tasks || [])], notes: [...(deskLocal.current.purged.notes || [])] },
    }
    if (fresh.length) {
      const messages = fresh.filter((event) => event.type === 'chat' && event.message?.id).map((event) => event.message)
      if (messages.length && acting) {
        setChat((current) => {
          const ids = new Set(current.map((item) => item.id))
          const added = messages.filter((item) => !ids.has(item.id))
          return added.length ? [...current, ...added] : current
        })
        const foreign = messages.filter((item) => item.from !== person?.email)
        if (foreign.length && tabRef.current !== 'github-tz') {
          const last = foreign[foreign.length - 1]
          notify(`Чат · ${last.sender}: ${String(last.text).slice(0, 90)}`)
          showSystemNotice(`RESTPRIME · ${last.sender}`, String(last.text).slice(0, 140))
        }
      }
      const taskEvents = fresh.filter((event) => event.type === 'task' && event.task?.id)
      if (taskEvents.length) {
        const removed = taskEvents.filter((event) => event.op === 'remove').map((event) => event.task.id)
        if (removed.length) next.purged = rememberPurged(next.purged, 'tasks', removed)
        const deadTasks = new Set(next.purged.tasks || [])
        next.tasks = taskEvents.reduce((list, event) => {
          if (event.op === 'remove' || deadTasks.has(event.task.id)) return list.filter((item) => item.id !== event.task.id)
          if (list.some((item) => item.id === event.task.id)) return list.map((item) => (item.id === event.task.id ? event.task : item))
          return [event.task, ...list]
        }, next.tasks)
        const logs = taskEvents.map((event) => event.log).filter(Boolean)
        if (logs.length) next.taskLog = [...logs.filter((log) => !next.taskLog.some((item) => item.id === log.id)).reverse(), ...next.taskLog].slice(0, 200)
      }
      const noteEvents = fresh.filter((event) => event.type === 'note' && event.note?.id && (event.note.scope === 'group' || event.note.owner === owner))
      if (noteEvents.length) {
        const removed = noteEvents.filter((event) => event.op === 'remove').map((event) => event.note.id)
        if (removed.length) next.purged = rememberPurged(next.purged, 'notes', removed)
        next.notes = noteEvents.reduce((list, event) => {
          if (event.op === 'remove') return list.filter((item) => item.id !== event.note.id)
          return upsertNote(list, event.note)
        }, next.notes)
        const last = noteEvents[noteEvents.length - 1]
        if (last.note.scope === 'group' && last.note.from !== person?.email && !notesOpen && !isTrashed(last.note)) {
          notify(`Общая заметка · ${last.note.by}: ${String(last.note.title || last.note.body).slice(0, 90)}`)
        }
      }
    }
    const decisions = events.filter((event) => event.type === 'decision' && event.email)
    if (decisions.length) {
      setAccess((current) => ({
        ...current,
        users: current.users.map((user) => {
          const hit = decisions.filter((item) => item.email === user.email).at(-1)
          if (!hit || user.status !== 'pending' || !user.passwordHash) return user
          return { ...user, status: hit.status === 'active' ? 'active' : 'rejected' }
        }),
      }))
    }
    collectDesk(events).forEach((snap) => { next = absorbDesk(next, snap, owner) })
    let vaultSignups = []
    if (!RELAY_TEST && Date.now() - vaultPullAt.current > 90000) {
      vaultPullAt.current = Date.now()
      const vault = await pullTeamVault()
      next = absorbDesk(next, vault, owner)
      vaultSignups = vault.signups || []
    }
    const actingDev = Boolean(person?.status === 'active' && (person.role === 'developer' || person.email === ADMIN_EMAIL))
    if (actingDev) {
      const added = absorbRemoteSignups([
        ...events.filter((event) => event.type === 'signup'),
        ...vaultSignups,
      ])
      if (added.length) {
        notify(added.length === 1 ? `Новая заявка: ${added[0].name}. Откройте «Заявки».` : `Новых заявок: ${added.length}. Откройте «Заявки».`)
        showSystemNotice('RESTPRIME: новая заявка', added.map((item) => `${item.name} · ${item.email}`).join('\n'))
      }
    }
    if (person?.email) next = { ...next, notes: claimGuestNotes(next.notes, person.email) }
    deskLocal.current = next
    setTasks((current) => (sameList(current, next.tasks) ? current : next.tasks))
    setTaskLog((current) => (sameList(current, next.taskLog) ? current : next.taskLog))
    setNotes((current) => (sameList(current, next.notes) ? current : next.notes))
    setPurged((current) => (JSON.stringify(current) === JSON.stringify(next.purged) ? current : next.purged))
    if (next.days?.length) {
      setDays((current) => (JSON.stringify(packDays(current)) === JSON.stringify(packDays(next.days)) ? current : next.days))
    }
    const got = next.tasks.length + next.notes.filter((note) => note.scope === 'group' || note.owner === owner).length
    if (!deskNotice.current && got > had) {
      deskNotice.current = true
      notify('Задачи и заметки подтянулись с другого устройства.')
    }
    deskReady.current = true
    if (person) queueDeskPush()
  }

  syncTeamRef.current = syncTeam

  async function pullDeskNow() {
    try {
      deskLastSent.current = ''
      await syncTeam()
      await flushDesk(true)
      setTeamState('online')
      notify('Подтянул задачи и заметки с другого устройства. Если вы на компьютере — список ушёл на телефон.')
    } catch {
      setTeamState('offline')
      notify('Сейчас нет сети — список с этого устройства. Когда сеть вернётся, подтянется общее.')
    }
  }

  function decisionPatch(status) {
    if (status === 'review') return { status, decidedBy: '', decidedRole: '', decidedAt: '' }
    return { status, decidedBy: session?.name || 'Команда', decidedRole: roleLabel(session?.role), decidedAt: new Date().toISOString() }
  }

  function setDayStatus(dayNumber, status) {
    if (!requireAct()) return
    const item = days.find((entry) => entry.day === dayNumber)
    if (item) remember(item)
    patchDay(dayNumber, decisionPatch(status))
    const label = status === 'agreed' ? 'Согласовано' : status === 'approved' ? 'Утвердил' : 'На проверку'
    notify(item ? `${formatLong(dateForDay(item.day))} · «${item.title}»: ${label}. Команда видит это везде.` : `Статус: ${label}.`)
    if (item && status !== 'review') {
      pushMessage(`${session?.name || 'Команда'} · ${label}: ${formatLong(dateForDay(item.day))}, ${item.title}`, {
        kind: 'decision',
        day: item.day,
        title: item.title,
        body: shownPost(item),
      })
    }
  }

  function adaptForDay(dayNumber, sourceText) {
    if (!requireAct()) return
    const target = days.find((item) => item.day === dayNumber)
    if (!target) {
      notify('Этот день не найден в плане. Текст не записан.')
      return
    }
    const text = adaptSourceToToday(target, sourceText)
    remember(target)
    patchDay(target.day, { format: 'short', postText: text, status: 'review' })
    setFocus(target.day)
    setGoalOpen(false)
    setTab('posts-edit')
    notify(`Переработано: ${formatLong(dateForDay(target.day))} · «${target.title}».`)
  }

  function adaptForToday(sourceText) {
    adaptForDay(todayNumber, sourceText)
  }

  function openGoal(source) {
    setGoalSource(source?.text ? { text: source.text, title: source.channelTitle || source.title || '' } : null)
    setGoalOpen(true)
  }

  function approve(dayNumber) {
    if (!requireAct()) return
    const item = days.find((entry) => entry.day === dayNumber)
    if (item) remember(item)
    patchDay(dayNumber, decisionPatch('approved'))
    setFocus(dayNumber)
    if (item) {
      pushMessage(`${session?.name || 'Команда'} утвердил: ${formatLong(dateForDay(item.day))}, ${item.title}`, {
        kind: 'decision',
        day: item.day,
        title: item.title,
        body: shownPost(item),
      })
    }
    notify(item ? `Утверждено: ${formatLong(dateForDay(item.day))} · «${item.title}».` : 'День утверждён и отправлен в комнату.')
  }

  function forwardDay(item, kind) {
    if (!requireAct()) return
    pushMessage(kind === 'theme' ? `Пересылаю тему на ${formatLong(dateForDay(item.day))}.` : `Пересылаю пост на ${formatLong(dateForDay(item.day))}.`, {
      kind,
      day: item.day,
      title: item.title,
      body: kind === 'theme' ? item.warmupTheme : shownPost(item),
    })
    setTab('github-tz')
    notify(kind === 'theme' ? 'Тема в комнате команды.' : 'Пост в комнате команды.')
  }

  function setFormat(dayNumber, format) {
    if (!requireAct()) return
    const item = days.find((entry) => entry.day === dayNumber)
    if (!item) return
    const patch = { format }
    if (format === 'wide' && !item.wideText) patch.wideText = wideFromDay(item)
    patchDay(dayNumber, patch)
    setFocus(dayNumber)
  }

  function improveDay(dayNumber) {
    if (!requireAct()) return
    const item = days.find((entry) => entry.day === dayNumber)
    if (!item) return
    remember(item)
    const variant = (item.variant || 0) + 1
    const result = autoPlan(days, { signals, only: [dayNumber], force: true, variant })
    const next = result.days.find((entry) => entry.day === dayNumber)
    patchDay(dayNumber, { postText: next.postText, wideText: next.wideText, auto: next.auto, variant, manual: false, status: 'review' })
    notify(`${item.format === 'wide' ? `Широкий пост, ${wordCount(shownPost(next))} слов` : 'Новая версия поста'}: ${formatLong(dateForDay(item.day))} · «${item.title}». Фразы других дней не повторяются.`)
    setFocus(dayNumber)
  }

  function runAutoPlan() {
    if (!requireAct()) return
    const result = autoPlan(days, { signals, fromDay: Math.max(1, todayNumber || 1) })
    if (!result.changed.length) {
      notify('Пересобирать нечего: все дни впереди утверждены или правились вручную.')
      return
    }
    remember({ kind: 'days', items: days })
    setDays(result.days)
    setAutoFeedAt(signals.fetchedAt)
    notify(`Автоплан по ленте от ${feedLabel(signals.fetchedAt)}: пересобрано дней — ${result.changed.length}. Утверждённые и ручные не тронуты.`)
  }

  function fixRepeats() {
    if (!requireAct()) return
    const flagged = Object.keys(repeats).map(Number)
    const only = flagged.filter((dayNumber) => !days.find((entry) => entry.day === dayNumber)?.manual)
    if (!only.length) {
      notify(flagged.length ? 'Повторы остались только в днях с ручной правкой. Их меняйте в «Редакторе».' : 'Повторов нет.')
      return
    }
    remember({ kind: 'days', items: days })
    const result = autoPlan(days, { signals, only, force: true, variant: 1 })
    setDays(result.days)
    notify(`Повторы убраны: пересобрано дней — ${result.changed.length}. Эти дни снова «На проверку».`)
  }

  function toggleExtension(dayNumber, id) {
    if (!requireAct()) return
    const item = days.find((entry) => entry.day === dayNumber)
    if (!item) return
    const current = item.extensions || []
    const extensions = current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]
    patchDay(dayNumber, { extensions })
  }

  function refineReel(dayNumber) {
    if (!requireAct()) return
    const item = days.find((entry) => entry.day === dayNumber)
    if (!item) return
    remember(item)
    patchDay(dayNumber, improveReel(item))
    setFocus(dayNumber)
    notify(`Сценарий рилса: ${formatLong(dateForDay(item.day))} · «${item.title}».`)
  }

  function placeAgentText(dayNumber, text) {
    if (!requireAct()) return
    const target = days.find((item) => item.day === dayNumber)
    if (!target) {
      notify('Этот день не найден в плане. Текст не записан.')
      return
    }
    remember(target)
    patchDay(target.day, { format: 'short', postText: text, status: 'review' })
    setFocus(target.day)
    notify(`Пересобрано: ${formatLong(dateForDay(target.day))} · «${target.title}».`)
  }

  function openRework(postId = '') {
    setReworkFocus(postId || '')
    setTab('rework')
    setGoalOpen(false)
  }

  function placeRework(dayNumber, item) {
    if (!requireAct()) return
    const target = days.find((entry) => entry.day === dayNumber)
    if (!target) {
      notify('Этот день не найден в плане. Текст не записан.')
      return
    }
    remember(target)
    patchDay(target.day, { format: 'short', postText: item.text, status: 'review', manual: true, auto: { why: item.why, refs: item.url ? [{ from: item.from, url: item.url }] : [], at: new Date().toISOString() } })
    setFocus(target.day)
    notify(`Переработка поставлена на ${formatLong(dateForDay(target.day))}. День помечен ручным — автоплан его не перепишет.`)
  }

  function placeIdeaPost(dayNumber, post) {
    if (!requireAct()) return
    const target = days.find((item) => item.day === dayNumber)
    if (!target) {
      notify('Этот день не найден в плане. Текст не записан.')
      return
    }
    remember(target)
    patchDay(target.day, { format: 'short', postText: post.text, status: 'review', manual: true, auto: { why: post.why, refs: post.refs || [], at: new Date().toISOString() } })
    setFocus(target.day)
    notify(`Поставлено на ${formatLong(dateForDay(target.day))}: «${post.title}». День помечен ручным — автоплан его не перепишет.`)
  }

  function openReview(item) {
    if (!requireAct()) return
    remember(item)
    patchDay(item.day, { status: 'review' })
    setReviewDay(item.day)
    notify(`На проверке: ${formatLong(dateForDay(item.day))} · «${item.title}».`)
  }

  function applyFormat(dayNumber, format) {
    const item = days.find((entry) => entry.day === dayNumber)
    if (!item) return
    const hall = item.occupancy || occupancyForDay(dayNumber)
    if (hall?.status === 'booked') {
      notify(`${formatLong(dateForDay(dayNumber))} занят: ${hall.title}. Свой формат на эту дату не ставим.`)
      return
    }
    if (hall?.status === 'event') {
      notify(`${formatLong(dateForDay(dayNumber))} уже в сетке ноября: «${hall.title}».`)
      return
    }
    const event = packEvent(format)
    remember(item)
    const reel = rebuildReel({ ...item, event })
    patchDay(dayNumber, {
      event,
      warmupTheme: format.title,
      status: item.status === 'approved' || item.status === 'agreed' ? 'review' : item.status,
      ...reel,
    })
    setFocus(dayNumber)
    setTab('events-30')
    notify(`«${format.title}» стоит на ${formatLong(dateForDay(item.day))} плюсом к посту, плану и рилсу. Текст дня не стёрт.`)
  }

  function removeEvent(dayNumber) {
    const item = days.find((entry) => entry.day === dayNumber)
    if (!item?.event) return
    if (item.occupancy?.status === 'event') {
      notify(`«${item.event.title}» из сетки ноября. Снять его можно, только сменив сетку.`)
      return
    }
    const source = contentPlan.find((entry) => entry.day === ((dayNumber - 1) % 30) + 1)
    remember(item)
    patchDay(dayNumber, { event: null, warmupTheme: source?.warmupTheme || item.warmupTheme })
    notify(`Мероприятие снято с ${formatLong(dateForDay(item.day))}. Пост дня на месте.`)
  }

  function applyReelSource(dayNumber, source) {
    if (!requireAct()) return
    const item = days.find((entry) => entry.day === dayNumber)
    if (!item) return
    const dish = String(item.dish || '').startsWith('без тарелки') ? 'зал без тарелки' : item.dish
    remember(item)
    patchDay(dayNumber, {
      reelHook: String(source.hook || source.title).replaceAll('{dish}', dish),
      reelScript: `По заметке «${source.source}»: ${source.title}. Снимаем в KEDR сцену «${item.scene}». В кадре: ${dish}. В конце kedr-res.ru.`,
      reelAudio: 'Живой звук зала, без закадровой музыки',
    })
    notify(`Сценарий на ${formatLong(dateForDay(item.day))} по «${source.source}». Пост дня не менялся.`)
  }

  function restoreDay(dayNumber) {
    const source = contentPlan.find((item) => item.day === ((dayNumber - 1) % 30) + 1)
    const current = days.find((item) => item.day === dayNumber)
    if (!source || !current) return
    remember(current)
    patchDay(dayNumber, {
      title: source.title,
      postText: source.postText,
      wideText: '',
      reelHook: source.reelHook,
      reelScript: source.reelScript,
      warmupTheme: source.warmupTheme,
    })
    notify(`Вернул текст плана: ${formatLong(dateForDay(current.day))} · «${current.title}».`)
  }

  function addLiveChannel(draft) {
    const result = addChannel(channelPrefs, draft)
    if (result.error) {
      notify(result.error)
      return { ok: false }
    }
    setChannelPrefs(result.prefs)
    notify(result.restored ? `Вернул «${result.channel.title}» в список.` : `Канал «${result.channel.title}» добавлен.`)
    return { ok: true, id: result.channel?.id }
  }

  function hideLiveChannel(id) {
    const result = removeChannel(channelPrefs, id)
    setChannelPrefs(result.prefs)
    const name = result.removed?.title || result.hidden?.title || id
    notify(result.removed ? `Убрал свой канал «${name}».` : `Убрал «${name}». Вернуть можно в блоке «Убраны».`)
  }

  function restoreLiveChannel(id) {
    setChannelPrefs(restoreChannel(channelPrefs, id))
    notify('Канал снова в списке.')
  }

  function restoreLiveAll() {
    setChannelPrefs(restoreAll(channelPrefs))
    notify('Вернул убранные каналы.')
  }

  function writeChannel(channel, format) {
    if (!requireAct()) return
    const posts = telegramFeed.channels?.[channel.id]?.posts || []
    remember(day)
    const text = writeLikeChannel(day, channel, posts, format)
    if (format === 'wide') patchDay(day.day, { format: 'wide', wideText: text })
    else patchDay(day.day, { format: 'short', postText: text })
    setTab('posts-30')
    notify(`${format === 'wide' ? 'Широкий' : 'Короткий'} пост в тоне «${channel.title}»: ${formatLong(dateForDay(day.day))} · «${day.title}».`)
  }

  function writeNews(story, format) {
    if (!requireAct()) return
    remember(day)
    const text = writeFromNews(day, story, format)
    if (format === 'wide') patchDay(day.day, { format: 'wide', wideText: text })
    else patchDay(day.day, { format: 'short', postText: text })
    setTab('posts-30')
    notify(`${format === 'wide' ? 'Широкий' : 'Короткий'} пост по «${story.source}»: ${formatLong(dateForDay(day.day))} · «${day.title}».`)
  }

  function rebuildDay(dayNumber, trend) {
    if (!requireAct()) return
    const item = days.find((entry) => entry.day === dayNumber)
    if (!item) return
    const picked = trend?.id ? trend : nextTrend(item.trendId)
    const variant = (item.variant || 0) + 1
    const text = autoPlan(days, { signals, only: [dayNumber], force: true, variant }).days.find((entry) => entry.day === dayNumber)
    remember(item)
    patchDay(dayNumber, { ...applyTrend(item, picked), postText: text.postText, wideText: text.wideText, auto: text.auto, variant, manual: false, status: 'review' })
    setFocus(dayNumber)
    notify(`Пересобрано: ${formatLong(dateForDay(item.day))} · «${item.title}». Рилс по приёму «${picked.name}».`)
  }

  function logTask(text) {
    setTaskLog((current) => [{ id: uid(), at: taskStamp(), text }, ...current].slice(0, 200))
  }

  function ownerName(assignee) {
    if (String(assignee).startsWith('role:')) return roleLabel(assignee.slice(5))
    return members.find((member) => member.email === assignee)?.name || 'команда'
  }

  function addTask(draft) {
    if (!requireAct()) return
    const task = touch({ id: uid(), title: draft.title, assignee: draft.assignee, due: draft.due || isoDate(clock), day: draft.day || null, by: session.name, createdAt: taskStamp(), doneAt: '', doneBy: '' })
    setTasks((current) => [task, ...current])
    const line = `${session.name} поставил «${task.title}» → ${ownerName(task.assignee)}`
    logTask(line)
    shareTask('add', task, line)
    pushMessage(`Задача: ${task.title} → ${ownerName(task.assignee)}`)
    notify(`Задача поставлена: ${ownerName(task.assignee)}.`)
  }

  function toggleTask(id) {
    if (!requireAct()) return
    const task = tasks.find((item) => item.id === id)
    if (!task || isTrashed(task)) return
    const closing = !task.doneAt
    const next = touch({ ...task, doneAt: closing ? taskStamp() : '', doneBy: closing ? session.name : '' })
    setTasks((current) => current.map((item) => (item.id === id ? next : item)))
    const line = closing ? `${session.name} выполнил «${task.title}»` : `${session.name} вернул в работу «${task.title}»`
    logTask(line)
    shareTask('update', next, line)
    if (closing) pushMessage(`Выполнено: ${task.title}`)
    notify(closing ? `Выполнено: «${task.title}».` : `Снова в работе: «${task.title}».`)
  }

  function editTask(id, draft) {
    if (!requireAct()) return false
    const task = tasks.find((item) => item.id === id)
    if (!task || isTrashed(task)) return false
    const title = String(draft.title || '').trim()
    if (!title) {
      notify('Напишите, что сделать.')
      return false
    }
    const next = {
      ...task,
      title,
      assignee: draft.assignee || task.assignee,
      due: draft.due || task.due,
      day: draft.day ? Number(draft.day) : null,
      editedAt: taskStamp(),
      editedBy: session.name,
      editedMs: Date.now(),
    }
    const stamped = touch(next)
    const same = stamped.title === task.title && stamped.assignee === task.assignee && stamped.due === task.due && Number(stamped.day || 0) === Number(task.day || 0)
    if (same) {
      notify('Ничего не изменилось.')
      return true
    }
    setTasks((current) => current.map((item) => (item.id === id ? stamped : item)))
    const bits = [`${session.name} изменил «${task.title}»`]
    if (stamped.title !== task.title) bits.push(`текст: «${stamped.title}»`)
    if (stamped.assignee !== task.assignee) bits.push(`исполнитель: ${ownerName(stamped.assignee)}`)
    if (stamped.due !== task.due) bits.push(`срок: ${stamped.due}`)
    const line = bits.join(', ')
    logTask(line)
    shareTask('update', stamped, line)
    notify(`Задача обновлена: «${stamped.title}».`)
    return true
  }

  function removeTask(id) {
    if (!requireAct()) return
    const task = tasks.find((item) => item.id === id)
    if (!task || isTrashed(task)) return
    const next = touch(moveToTrash(task, session.name, taskStamp()))
    setTasks((current) => current.map((item) => (item.id === id ? next : item)))
    const line = `${session.name} отправил в корзину «${task.title}»`
    logTask(line)
    shareTask('update', next, line)
    notify(`Задача в корзине: «${task.title}». Можно вернуть.`)
  }

  function restoreTask(id) {
    if (!requireAct()) return
    const task = tasks.find((item) => item.id === id)
    if (!task || !isTrashed(task)) return
    const next = touch(takeFromTrash(task))
    setTasks((current) => current.map((item) => (item.id === id ? next : item)))
    const line = `${session.name} вернул из корзины «${task.title}»`
    logTask(line)
    shareTask('update', next, line)
    notify(`Задача вернулась: «${task.title}».`)
  }

  function purgeTask(id) {
    if (!requireAct()) return
    const task = tasks.find((item) => item.id === id)
    if (!task) return
    if (!window.confirm('Удалить задачу навсегда? Вернуть будет нельзя.')) return
    setPurged((current) => rememberPurged(current, 'tasks', [id]))
    setTasks((current) => current.filter((item) => item.id !== id))
    const line = `${session.name} стёр навсегда «${task.title}»`
    logTask(line)
    shareTask('remove', task, line)
    notify(`Задача удалена навсегда: «${task.title}».`)
  }

  function emptyTrash() {
    const notesToPurge = notes.filter((note) => isTrashed(note) && canEditNote(note, session, canAct))
    const tasksToPurge = canAct ? tasks.filter(isTrashed) : []
    if (!notesToPurge.length && !tasksToPurge.length) {
      notify('В корзине нечего очищать.')
      return
    }
    if (!window.confirm('Очистить корзину? Всё, что можно стереть, удалится навсегда.')) return
    if (notesToPurge.length) {
      const ids = notesToPurge.map((note) => note.id)
      setPurged((current) => rememberPurged(current, 'notes', ids))
      const gone = new Set(ids)
      setNotes((current) => current.filter((note) => !gone.has(note.id)))
      notesToPurge.forEach((note) => shareNote('remove', note))
    }
    if (tasksToPurge.length) {
      const ids = tasksToPurge.map((task) => task.id)
      setPurged((current) => rememberPurged(current, 'tasks', ids))
      const gone = new Set(ids)
      setTasks((current) => current.filter((task) => !gone.has(task.id)))
      tasksToPurge.forEach((task) => {
        const line = `${session.name} стёр навсегда «${task.title}»`
        logTask(line)
        shareTask('remove', task, line)
      })
    }
    notify('Корзина очищена.')
  }

  function seedDayTasks() {
    if (!requireAct() || !todayDay) return
    const when = formatLong(dateForDay(todayDay.day))
    const due = isoDate(clock)
    const plan = [
      { title: `Проверить и утвердить пост на ${when}`, assignee: 'role:director' },
      { title: `Подготовить кадр: ${todayDay.dish}`, assignee: 'role:chef' },
      { title: `Опубликовать пост ${when} в Telegram и Instagram`, assignee: 'role:admin' },
    ].filter((item) => !livingOf(tasks).some((task) => task.title === item.title && !task.doneAt))
    if (!plan.length) {
      notify('Задачи этого дня уже стоят.')
      return
    }
    const fresh = plan.map((item) => touch({ id: uid(), ...item, due, day: todayDay.day, by: session.name, createdAt: taskStamp(), doneAt: '', doneBy: '' }))
    setTasks((current) => [...fresh, ...current])
    const line = `${session.name} раздал задачи на ${when}: ${fresh.length}`
    logTask(line)
    fresh.forEach((task, index) => shareTask('add', task, index === fresh.length - 1 ? line : ''))
    notify(`Задачи на ${when} розданы по ролям.`)
  }

  function createReel(draft) {
    if (!requireAct()) return
    const title = String(draft.title || '').trim()
    if (!title) return
    remember({ kind: 'reels', items: extraReels })
    setExtraReels((current) => [{
      id: uid(),
      title,
      hook: String(draft.hook || '').trim() || title,
      shots: String(draft.shots || '').trim() || 'Кадр без привязки к посту дня.',
      sound: 'Живой звук зала',
    }, ...current])
    notify('Новый рилс сохранён отдельно от постов.')
  }

  function placeReel(dayNumber, reel) {
    if (!requireAct()) return
    const item = days.find((entry) => entry.day === dayNumber)
    if (!item) return
    remember(item)
    patchDay(dayNumber, {
      reelHook: reel.hook,
      reelScript: reel.shots,
      reelAudio: reel.sound || 'Живой звук зала',
    })
    notify(`Ролик «${reel.title}» на ${formatLong(dateForDay(item.day))}. Пост «${item.title}» не менялся.`)
  }

  function openChannel(kind, item) {
    if (!requireAct()) return
    setFocus(item.day)
    setModal(kind)
  }

  function analyze(preset) {
    const known = preset || videoPresets.find((item) => item.url === url.trim())
    setBusy(true)
    setResult(null)
    window.setTimeout(() => {
      setResult(known || {
        title: 'Разбор по ссылке',
        hookAnalysis: 'Первые две секунды — действие с блюдом, без приветствия в кадре.',
        pacing: 'Три склейки короче трёх секунд. Удержание держит звук кухни.',
        audioTrigger: 'Живой огонь и нож, без студийного трека.',
        kedrAdaptation: `Берём ближайший день плана (${day.title}) и ставим плашку брони kedr-res.ru на восьмой секунде.`,
      })
      setBusy(false)
    }, 1200)
  }

  function exportCsv() {
    const header = 'day,title,pillar,status,dish,post\n'
    const body = days.map((item) => [item.day, item.title, item.pillar, item.status, item.dish, shownPost(item)]
      .map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\n')
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'kedr-30-posts.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  function addFiles(event) {
    if (!requireAct()) return
    const picked = [...event.target.files].map((file) => ({
      name: file.name,
      type: file.name.split('.').pop().toUpperCase(),
      size: `${Math.max(1, Math.round(file.size / 1024))} КБ`,
      url: URL.createObjectURL(file),
      insight: 'Открывается отдельной ссылкой, пока эта вкладка браузера не закрыта.',
    }))
    setFiles((current) => [...picked, ...current])
    notify(picked.length ? `В список добавлено файлов: ${picked.length}.` : 'Файл не выбран.')
    event.target.value = ''
  }

  async function login({ email, password }) {
    const clean = email.trim().toLowerCase()
    const fresh = applyStaff(access)
    const person = fresh.users.find((user) => user.email === clean)
    if (!person) {
      setAuthError('Такой почты нет. Зарегистрируйтесь.')
      return
    }
    setAuthBusy(true)
    let passwordHash = ''
    try {
      passwordHash = await hashPassword(password)
    } catch {
      setAuthBusy(false)
      setAuthError('Не удалось проверить пароль. Обновите страницу.')
      return
    }
    setAuthBusy(false)
    if (passwordHash !== person.passwordHash) {
      setAuthError('Пароль не подошёл.')
      return
    }
    if (person.status === 'rejected') {
      setAuthError('Заявку отклонили.')
      return
    }
    setAccess({ ...fresh, sessionEmail: clean })
    setAuthMode(null)
    setAuthError('')
    notify(person.status === 'active' ? `Вход выполнен: ${roleLabel(person.role)}.` : 'Вход есть. Кнопки откроются после подтверждения.')
  }

  async function register({ name, email, password, role, phrase }) {
    const clean = email.trim().toLowerCase()
    if (!name.trim()) {
      setAuthError('Напишите имя.')
      return
    }
    if (normalizePhrase(phrase).length < 4) {
      setAuthError('Секретная фраза короче четырёх символов.')
      return
    }
    if (String(password || '').length < 6) {
      setAuthError('Пароль короче шести символов.')
      return
    }
    if (access.users.some((user) => user.email === clean)) {
      setAuthError('Эта почта уже есть. Войдите или дождитесь подтверждения.')
      return
    }
    setAuthBusy(true)
    setAuthError('')
    let passwordHash = ''
    let secretHash = ''
    try {
      passwordHash = await hashPassword(password)
      secretHash = await hashPassword(normalizePhrase(phrase))
    } catch {
      setAuthBusy(false)
      setAuthError('Не удалось сохранить пароль. Обновите страницу и попробуйте снова.')
      return
    }
    const person = {
      id: uid(),
      name: name.trim(),
      email: clean,
      passwordHash,
      secretHash,
      role,
      status: 'pending',
      at: stamp(),
    }
    setAccess((current) => ({
      ...current,
      sessionEmail: clean,
      users: current.users.some((user) => user.email === clean) ? current.users : [...current.users, person],
      notices: [{ id: uid(), text: `${person.name} (${roleLabel(role)}) зарегистрировался: ${person.email}`, at: stamp() }, ...current.notices],
    }))
    setAuthMode(null)
    notify('Отправляем заявку разработчику…')
    try {
      const sent = await announceSignup(person)
      try { localStorage.setItem(`restprime-ping-${clean}`, String(Date.now())) } catch { /* память закрыта */ }
      notify(sent ? 'Заявка ушла разработчику. Кнопки откроются, как только он подтвердит.' : 'Заявка сохранена на этом телефоне. Нажмите «Отправить ещё раз» в плашке сверху.')
    } catch {
      notify('Заявка сохранена. Сеть не ответила — нажмите «Отправить ещё раз» в плашке сверху.')
    } finally {
      setAuthBusy(false)
    }
  }

  async function resendMine() {
    if (!session || session.status !== 'pending') return
    try {
      const sent = await announceSignup(session)
      try { localStorage.setItem(`restprime-ping-${session.email}`, String(Date.now())) } catch { /* память закрыта */ }
      notify(sent ? 'Заявка отправлена ещё раз.' : 'Сеть не ответила. Проверьте интернет и попробуйте снова.')
    } catch {
      notify('Сеть не ответила. Проверьте интернет и попробуйте снова.')
    }
  }

  async function syncRelay() {
    const events = await pollRelay()
    setRelayState('online')
    const fresh = events.filter((event) => !relaySeen.current.has(event.relayId))
    fresh.forEach((event) => relaySeen.current.add(event.relayId))
    if (!fresh.length) {
      pingIfQuiet(events)
      return
    }
    const known = new Map(access.users.map((user) => [user.email, user]))
    const added = []
    const decided = []
    const repeatDecisions = []
    for (const event of fresh) {
      const local = known.get(event.email)
      if (event.type === 'signup' && isDeveloper) {
        if (!local) {
          const person = { id: event.id || uid(), name: event.name, email: event.email, role: event.role, status: 'pending', at: event.at || stamp(), remote: true }
          known.set(event.email, person)
          added.push(person)
        } else if (local.status !== 'pending' && local.email !== ADMIN_EMAIL && !events.some((item) => item.type === 'decision' && item.email === local.email && item.time >= event.time)) {
          repeatDecisions.push(local)
        }
      }
      if (event.type === 'decision' && local && local.status === 'pending' && local.passwordHash) {
        decided.push({ email: event.email, status: event.status === 'active' ? 'active' : 'rejected' })
      }
      if (event.type === 'recovery' && isDeveloper) {
        setAccess((current) => (current.notices.some((notice) => notice.relayId === event.relayId) ? current : {
          ...current,
          notices: [{ id: uid(), relayId: event.relayId, text: `${event.name} просит восстановить пароль: ${event.email}`, at: stamp() }, ...current.notices],
        }))
      }
    }
    if (added.length) {
      setAccess((current) => ({
        ...current,
        users: [...current.users, ...added.filter((person) => !current.users.some((user) => user.email === person.email))],
        notices: [...added.map((person) => ({ id: uid(), text: `${person.name} (${roleLabel(person.role)}) зарегистрировался: ${person.email}`, at: stamp() })), ...current.notices],
      }))
      notify(added.length === 1 ? `Новая заявка: ${added[0].name}, ${roleLabel(added[0].role)}. Откройте «Заявки».` : `Новых заявок: ${added.length}. Откройте «Заявки».`)
      showSystemNotice('RESTPRIME: новая заявка', added.map((person) => `${person.name} · ${person.email}`).join('\n'))
    }
    if (decided.length) {
      setAccess((current) => ({
        ...current,
        users: current.users.map((user) => decided.find((item) => item.email === user.email) ? { ...user, status: decided.find((item) => item.email === user.email).status } : user),
      }))
      const mine = decided.find((item) => item.email === session?.email)
      if (mine) notify(mine.status === 'active' ? 'Разработчик подтвердил вход. Кнопки открыты.' : 'Разработчик отклонил заявку.')
    }
    repeatDecisions.forEach((person) => announceDecision(person, person.status))
    pingIfQuiet(events)
  }

  function pingIfQuiet(events) {
    if (!session || session.status !== 'pending' || !session.passwordHash) return
    if (events.some((event) => event.email === session.email && event.type === 'signup')) return
    let last = 0
    try { last = Number(localStorage.getItem(`restprime-ping-${session.email}`) || 0) } catch { /* память закрыта */ }
    if (Date.now() - last < 6 * 3600000) return
    try { localStorage.setItem(`restprime-ping-${session.email}`, String(Date.now())) } catch { /* память закрыта */ }
    resendSignup(session)
  }

  function showSystemNotice(title, body) {
    try {
      if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body })
    } catch { /* уведомления браузера недоступны */ }
  }

  async function enableSystemNotices() {
    if (!('Notification' in window)) {
      notify('Этот браузер не показывает системные уведомления. Подпишитесь на канал в приложении ntfy.')
      return
    }
    const result = await Notification.requestPermission()
    notify(result === 'granted' ? 'Уведомления браузера включены, пока вкладка открыта.' : 'Браузер запретил уведомления. Подпишитесь на канал в приложении ntfy.')
  }

  function confirmUser(id) {
    const person = access.users.find((user) => user.id === id)
    if (!person) return
    setAccess((current) => ({
      ...current,
      users: current.users.map((user) => (user.id === id ? { ...user, status: 'active' } : user)),
      notices: [{ id: uid(), text: `${person.name} в команде. Роль: ${roleLabel(person.role)}.`, at: stamp() }, ...current.notices],
    }))
    announceDecision(person, 'active').then((sent) => notify(sent ? `${person.name} подтверждён. У него кнопки откроются в течение минуты.` : `${person.name} подтверждён здесь, но сеть не ответила. Нажмите «Подтвердить» ещё раз позже.`))
  }

  function rejectUser(id) {
    const person = access.users.find((user) => user.id === id)
    if (!person) return
    setAccess((current) => ({
      ...current,
      users: current.users.map((user) => (user.id === id ? { ...user, status: 'rejected' } : user)),
      notices: [{ id: uid(), text: `Заявка ${person.name} отклонена.`, at: stamp() }, ...current.notices],
    }))
    announceDecision(person, 'rejected')
    notify(`Заявка ${person.name} отклонена.`)
  }

  async function resetPassword({ email, phrase, password }) {
    const clean = email.trim().toLowerCase()
    const person = access.users.find((user) => user.email === clean)
    if (!person) {
      setAuthError('Такой почты нет.')
      return
    }
    if (!person.secretHash) {
      setAuthError('Фраза ещё не задана. Отправьте заявку разработчику.')
      return
    }
    setAuthBusy(true)
    let secretHash = ''
    let passwordHash = ''
    try {
      secretHash = await hashPassword(normalizePhrase(phrase))
      passwordHash = await hashPassword(password)
    } catch {
      setAuthBusy(false)
      setAuthError('Не удалось проверить фразу. Обновите страницу и попробуйте снова.')
      return
    }
    setAuthBusy(false)
    if (secretHash !== person.secretHash) {
      setAuthError('Фраза не совпала.')
      return
    }
    setAccess((current) => ({
      ...current,
      users: current.users.map((user) => (user.email === clean ? { ...user, passwordHash } : user)),
    }))
    setAuthMode(null)
    setAuthError('')
    notify('Новый пароль сохранён. Можно входить.')
  }

  function requestRecovery(email) {
    const clean = email.trim().toLowerCase()
    const person = access.users.find((user) => user.email === clean)
    if (!person) {
      setAuthError('Такой почты нет.')
      return
    }
    setAccess((current) => ({
      ...current,
      notices: [{ id: uid(), text: `${person.name} просит восстановить пароль: ${person.email}`, at: stamp() }, ...current.notices],
    }))
    setAuthMode(null)
    setAuthError('')
    announceRecovery(person).then((sent) => notify(sent ? 'Просьба ушла разработчику: пуш и письмо.' : 'Сеть не ответила. Попробуйте ещё раз.'))
  }

  async function savePhrase(event) {
    event.preventDefault()
    if (!session || session.secretHash) return
    if (normalizePhrase(phraseDraft).length < 4) {
      notify('Фраза короче четырёх символов.')
      return
    }
    const secretHash = await hashPassword(normalizePhrase(phraseDraft))
    setAccess((current) => ({
      ...current,
      users: current.users.map((user) => (user.email === session.email ? { ...user, secretHash } : user)),
    }))
    setPhraseDraft('')
    notify('Секретная фраза сохранена в кабинете и больше не показывается.')
  }

  function saveProfile({ name, role }) {
    if (!session) return
    const cleanName = String(name || '').trim()
    if (cleanName.length < 2) {
      notify('Имя короче двух букв.')
      return
    }
    const allowed = session.email === ADMIN_EMAIL ? ROLES : SIGNUP_ROLES
    const nextRole = allowed.some((item) => item.id === role) ? role : session.role
    setAccess((current) => ({
      ...current,
      users: current.users.map((user) => (user.email === session.email ? { ...user, name: cleanName, role: nextRole } : user)),
    }))
    notify(`Профиль сохранён: ${cleanName}, ${roleLabel(nextRole)}.`)
  }

  function logout() {
    setAccess((current) => ({ ...current, sessionEmail: null }))
    setModal(null)
    setDeskOpen(false)
    notify('Вы вышли. Снова открыт только просмотр.')
  }

  const section = board === 'b2b'
    ? 'B2B'
    : board !== 'kedr'
      ? (extraBoards.find((item) => item.id === board)?.title || 'Дашборд')
      : (NAV.find((item) => item.id === (tab === 'analytics' ? 'check' : tab === 'calendar-year' || tab === 'plan-30' || tab === 'year-plan' ? 'plan-board' : tab === 'three-days' || tab === 'rework' ? 'ahead' : tab))?.title || 'Сегодня')
  const reviewItem = days.find((item) => item.day === reviewDay) || null
  const reelSources = news.filter((item) => REEL_SOURCE_IDS.includes(item.id))
  return (
    <div className="min-h-screen lg:flex">
      <Sidebar
        tab={tab}
        onTab={(id) => {
          if (id === 'plan-board' || id === 'calendar-year' || id === 'plan-30') setPlanMode(id === 'calendar-year' ? 'calendar' : 'days')
          if (id === 'ahead' || id === 'three-days' || id === 'rework') setAheadMode(id === 'rework' ? 'rework' : 'three')
          setBoard('kedr')
          setTab(id)
        }}
        open={navOpen}
        onClose={() => setNavOpen(false)}
        isDeveloper={isDeveloper}
        boards={extraBoards}
        board={board}
        onBoard={setBoard}
        hidden={hiddenNav}
        onToggleNav={(id) => setHiddenNav((current) => {
          const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
          saveHidden(next)
          return next
        })}
        onAddBoard={(title) => {
          const next = [...extraBoards, { id: boardId(), title, note: 'Свой стол кабинета' }]
          setExtraBoards(next)
          saveBoards(next)
          setBoard(next[next.length - 1].id)
        }}
      />
      <div className="min-w-0 flex-1">
      <TopBar
        title={section}
        dateLabel={todayLabel}
        isDeveloper={isDeveloper}
        pendingCount={pending.length}
        onDesk={() => setDeskOpen((open) => !open)}
        openTasks={livingOf(tasks).filter((task) => !task.doneAt).length}
        onTasks={() => { setDeskOpen(false); setNotesOpen(false); setTrashOpen(false); setTasksOpen(true) }}
        openNotes={livingNotes(notes, ownerKey(session)).filter((note) => !note.archived).length}
        onNotes={() => openNotesWindow()}
        trashCount={trashCount(tasks, notes, session)}
        onTrash={openTrashWindow}
        onMenu={() => setNavOpen(true)}
        onAuth={() => {
          if (session) setModal('session')
          else { setAuthError(''); setAuthMode('login') }
        }}
        onRegister={() => { setAuthError(''); setAuthMode('register') }}
        account={session}
      />
      <main className="relative z-10 mx-auto max-w-[1440px] space-y-6 px-4 pb-16 pt-6 sm:px-6">
        {!canAct && (!bannerHidden || session?.status === 'pending') && (
          <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-[#C9A96A]/20 bg-[#121A14]/60 py-3 pl-5 pr-12 text-sm leading-relaxed text-[#F4F0E6]/80">
            <p>{session?.status === 'pending'
              ? `Заявка у разработчика. Кнопки откроются сами, как только он подтвердит${relayState === 'offline' ? ' — сейчас нет связи, проверим позже' : ''}.`
              : session?.status === 'rejected' ? 'Заявку отклонили. Пока открыт только просмотр.' : 'Сейчас открыт просмотр. Чтобы утверждать дни и писать команде, зарегистрируйтесь. Разработчик подтвердит вход.'}</p>
            {!session && <button type="button" onClick={() => { setAuthError(''); setAuthMode('register') }} className="shrink-0 rounded-full bg-[#C9A96A] px-4 py-2 text-sm font-semibold text-[#0A0F0B]">Регистрация</button>}
            {session?.status === 'pending' && <button type="button" onClick={resendMine} className="shrink-0 rounded-full border border-[#C9A96A]/50 px-4 py-2 text-sm text-[#C9A96A]">Отправить ещё раз</button>}
            <button type="button" aria-label="Закрыть" onClick={() => { setBannerHidden(true); try { sessionStorage.setItem('restprime-banner', 'hidden') } catch { /* память закрыта */ } }} className="absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-full text-[#F4F0E6]/60 hover:bg-white/10 hover:text-[#F4F0E6]"><X size={16} /></button>
          </div>
        )}
        <Suspense fallback={<p className="py-16 text-center text-sm text-[#7A8580]">Открываем раздел…</p>}>
        <motion.div key={`${board}-${tab}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.28 }}>
        {board === 'b2b' && <B2bDesk onCopy={notify} />}
        {board !== 'kedr' && board !== 'b2b' && <BoardShell board={extraBoards.find((item) => item.id === board) || { title: 'Дашборд' }} onBack={() => setBoard('kedr')} />}
        {board === 'kedr' && tab === 'overview' && (
          <Dashboard
            day={todayDay}
            canAct={canAct}
            openTasks={livingOf(tasks).filter((task) => !task.doneAt).length}
            doneTasks={livingOf(tasks).filter((task) => task.doneAt).length}
            onPublish={() => openChannel('telegram', todayDay)}
            onEdit={() => { setFocus(todayDay.day); setTab('posts-edit') }}
            onOpenPlan={() => { setPlanMode('days'); setTab('plan-board') }}
            onOpenChannels={() => setTab('tg-channels')}
            onOpenThree={() => { setAheadMode('three'); setTab('ahead') }}
            onOpenCheck={() => setTab('check')}
            onOpenEvents={() => setTab('events-30')}
            decisions={chat.filter((item) => item.attachment?.kind === 'decision').slice(-3).reverse()}
            onReview={openReview}
            onStatus={setDayStatus}
            onToggleExtension={toggleExtension}
          />
        )}
        {board === 'kedr' && (tab === 'plan-board' || tab === 'plan-30' || tab === 'calendar-year' || tab === 'year-plan') && (
          <PlanBoard
            mode={tab === 'calendar-year' ? 'calendar' : tab === 'year-plan' ? 'year' : planMode}
            onMode={(mode) => { setPlanMode(mode); setTab(mode === 'calendar' ? 'calendar-year' : mode === 'year' ? 'year-plan' : 'plan-board') }}
            days={(
              <PlanView
                days={days}
                todayNumber={todayNumber}
                status={status}
                pillar={pillar}
                canAct={canAct}
                onStatus={setStatus}
                onPillar={setPillar}
                trends={trends}
                boards={trendBoards}
                onApproveAll={() => {
                  if (!requireAct()) return
                  const stamp = decisionPatch('approved')
                  setDays((current) => current.map((item) => ({ ...item, ...stamp })))
                  pushMessage(`${session?.name || 'Команда'} утвердил все 30 дней`, { kind: 'decision', day: todayDay?.day || 1, title: 'Весь план', body: 'Команда закрыла все дни.' })
                  notify('Все 30 дней утверждены. Команда видит зелёный статус везде.')
                }}
                onAutoPlan={runAutoPlan}
                onFixRepeats={fixRepeats}
                repeats={repeats}
                signals={signals}
                onOpen={(item) => { setFocus(item.day); setModal('day') }}
                onSetStatus={setDayStatus}
                onReview={openReview}
                onTelegram={(item) => openChannel('telegram', item)}
                onInstagram={(item) => openChannel('instagram', item)}
                onProject={(item) => openChannel('project', item)}
                onMatch={(trend) => rebuildDay(focus, trend)}
                onReplace={rebuildDay}
                onForward={forwardDay}
                onImprove={improveDay}
                onImproveReel={refineReel}
              />
            )}
            calendar={(
              <YearCalendar
                days={days}
                todayIso={isoDate(clock)}
                onOpenDay={(dayNumber) => { setFocus(dayNumber); setPlanMode('days'); setTab('plan-board') }}
                onCopy={async (text) => { await copyText(text); notify('Текст скопирован.') }}
              />
            )}
            year={<YearPlan from={clock} />}
          />
        )}
        {board === 'kedr' && tab === 'agent' && (
          <AIAgent
            days={days}
            day={day}
            canAct={canAct}
            onPick={setFocus}
            onRebuild={placeAgentText}
            onUndo={undoLast}
            onCopy={async (text) => { await copyText(text); notify('Текст агента скопирован.') }}
            onOpenRework={() => openRework()}
            packCount={reworkPack?.items?.length || 0}
          />
        )}
        {board === 'kedr' && tab === 'daily-desk' && (
          <DailyDesk
            days={days}
            today={todayDay}
            canAct={canAct}
            onCopy={async (text) => { await copyText(text); notify('Скопировано.') }}
            onStatus={setDayStatus}
          />
        )}
        {board === 'kedr' && (tab === 'ahead' || tab === 'three-days' || tab === 'rework') && (
          <AheadBoard
            mode={tab === 'rework' ? 'rework' : aheadMode}
            onMode={(mode) => { setAheadMode(mode); setTab(mode === 'rework' ? 'rework' : 'ahead') }}
            three={(
              <ThreeDaysDesk
                days={days}
                signals={signals}
                fromDay={(todayNumber || 0) + 1}
                canAct={canAct}
                onPlacePost={placeIdeaPost}
                onPlaceReel={placeReel}
                onSendChat={(text, attachment) => { if (!requireAct()) return; pushMessage(text, attachment); notify('Отправлено в чат команды.') }}
                onCopy={async (text) => { await copyText(text); notify('Скопировано.') }}
              />
            )}
            rework={(
              <ReworkDesk
                pack={reworkPack}
                days={days}
                focusId={reworkFocus}
                canAct={canAct}
                onPlace={placeRework}
                onSendChat={(text, attachment) => { if (!requireAct()) return; pushMessage(text, attachment); notify('Отправлено в чат команды.') }}
                onCopy={async (text) => { await copyText(text); notify('Скопировано.') }}
              />
            )}
          />
        )}
        {board === 'kedr' && (tab === 'check' || tab === 'analytics') && (
          <CheckDesk
            days={days}
            canAct={canAct}
            onOpen={(dayNumber) => { setFocus(dayNumber); setTab('posts-30') }}
            onRebuild={improveDay}
            onReview={openReview}
          />
        )}
        {board === 'kedr' && tab === 'events-30' && (
          <EventsDesk
            days={days}
            canAct={canAct}
            onOpenThemes={() => setTab('themes-30')}
            onOpenPosts={() => setTab('posts-30')}
            onOpenPlan={() => setTab('plan-30')}
            onOpenCalendar={() => setTab('calendar-year')}
            onRemove={removeEvent}
            onFocus={(dayNumber) => { setFocus(dayNumber); setTab('posts-30') }}
            onCopy={async (text) => { await copyText(text); notify('Анонс скопирован.') }}
          />
        )}
        {board === 'kedr' && tab === 'posts-30' && <PostsView days={days} todayNumber={todayNumber} canAct={canAct} onToggleExtension={toggleExtension} onSetStatus={setDayStatus} onReview={openReview} onCopy={async (text) => { await copyText(text); notify('Текст поста скопирован.') }} onExport={exportCsv} />}
        {board === 'kedr' && tab === 'posts-edit' && (
          <PostWorkshop
            days={days}
            day={day}
            canAct={canAct}
            repeats={repeats}
            onPick={setFocus}
            onStatus={setDayStatus}
            onFormat={setFormat}
            onToggleExtension={toggleExtension}
            onAuto={improveDay}
            onCopy={async (text) => { await copyText(text); notify('Текст поста скопирован.') }}
            onSave={(dayNumber, patch) => {
              if (!requireAct()) return
              const item = days.find((entry) => entry.day === dayNumber)
              if (item) remember(item)
              patchDay(dayNumber, { ...patch, manual: true })
              notify(item ? `Правка сохранена: ${formatLong(dateForDay(item.day))} · «${patch.title || item.title}». Автоплан этот день больше не трогает.` : 'Правка сохранена.')
            }}
          />
        )}
        {board === 'kedr' && tab === 'site-desk' && isDeveloper && (
          <SiteDesk
            days={days}
            notes={siteNotes}
            onNotes={(text) => { setSiteNotes(text); notify('Заметка кабинета сохранена.') }}
            onStatus={setDayStatus}
            onPatch={(dayNumber, patch) => {
              const item = days.find((entry) => entry.day === dayNumber)
              if (item) remember(item)
              patchDay(dayNumber, patch)
              notify(item ? `Записано: ${formatLong(dateForDay(item.day))} · «${item.title}».` : 'Текст записан.')
            }}
            onRestore={restoreDay}
          />
        )}
        {board === 'kedr' && tab === 'news-feed' && <TrendFeed items={recentNews} days={days} day={day} canAct={canAct} onPick={setFocus} onWrite={writeNews} />}
        {board === 'kedr' && tab === 'tg-channels' && (
          <ChannelDesk
            channels={channels}
            hidden={hiddenChannels}
            canAct={canAct}
            onWrite={writeChannel}
            onOpenRework={() => openRework()}
            onRework={(post) => openRework(`${post.channelId}-${post.id}`)}
            onAdd={addLiveChannel}
            onRemove={hideLiveChannel}
            onRestore={restoreLiveChannel}
            onRestoreAll={restoreLiveAll}
          />
        )}
        {board === 'kedr' && tab === 'reels-30' && (
          <ReelsView
            days={days}
            day={day}
            sources={reelSources}
            bank={REEL_BANK}
            custom={extraReels}
            canAct={canAct}
            onPick={setFocus}
            onImprove={refineReel}
            onApplySource={applyReelSource}
            onUseBank={placeReel}
            onCreate={createReel}
            onCopy={async (text) => { await copyText(text); notify('Текст рилса скопирован.') }}
          />
        )}
        {board === 'kedr' && tab === 'themes-30' && (
          <ThemesView
            days={days}
            day={day}
            formats={EVENT_FORMATS}
            groups={EVENT_GROUPS}
            sources={THEME_SOURCES}
            canAct={canAct}
            onPick={setFocus}
            onApply={applyFormat}
            onUndo={undoLast}
          />
        )}
        {board === 'kedr' && tab === 'files-tg' && (
          <FilesView
            files={files}
            telegram={telegram}
            canAct={canAct}
            onUpload={addFiles}
            onAddTelegram={(handle, role) => {
              if (!requireAct()) return
              if (!handle.trim()) return
              setTelegram((current) => [...current, { handle: handle.trim(), role, status: 'Отмечен в кабинете' }])
              notify('Аккаунт добавлен в список кабинета.')
            }}
            onDigest={() => { if (!requireAct()) return; notify('Сводка отмечена. Утренний бот появится вместе с Telegram API.') }}
          />
        )}
        {board === 'kedr' && tab === 'insta-analytics' && (
          <InstaView
            days={days}
            canAct={canAct}
            onOpen={(item) => { setFocus(item.day); setModal('day') }}
            onQueue={(item) => openChannel('instagram', item)}
            url={url}
            setUrl={setUrl}
            busy={busy}
            result={result}
            onAnalyze={analyze}
          />
        )}
        {board === 'kedr' && tab === 'github-tz' && (
          <TeamView
            messages={chat}
            members={members}
            teamState={teamState || 'connecting'}
            approved={approved}
            canAct={canAct}
            onSend={(text) => { if (!requireAct() || !text.trim()) return; pushMessage(text.trim()) }}
            onForward={forwardDay}
          />
        )}
        </motion.div>
        </Suspense>
      </main>
      <AssistantDock day={todayDay} date={clock} />
      </div>

      <ReviewSheet
        day={reviewItem}
        onClose={() => setReviewDay(null)}
        onApprove={() => { setDayStatus(reviewItem.day, 'approved'); setReviewDay(null) }}
        onAgree={() => { setDayStatus(reviewItem.day, 'agreed'); setReviewDay(null) }}
        onRedo={() => { improveDay(reviewItem.day); setReviewDay(null) }}
      />
      <ReleaseCorner
        days={days}
        focus={focus}
        open={goalOpen}
        source={goalSource}
        onOpen={() => setGoalOpen(true)}
        onClose={() => setGoalOpen(false)}
        onPick={(item) => {
          if (goalSource?.text) adaptForDay(item.day, goalSource.text)
          else { setFocus(item.day); setTab('posts-30'); setGoalOpen(false) }
        }}
      />
      {tasksOpen && (
        <TaskDesk
          tasks={tasks}
          log={taskLog}
          members={members}
          days={days}
          todayIso={isoDate(clock)}
          todayDay={todayNumber ? todayDay : null}
          canAct={canAct}
          session={session}
          notes={notes}
          onClose={() => setTasksOpen(false)}
          onAdd={addTask}
          onEdit={editTask}
          onToggle={toggleTask}
          onRemove={removeTask}
          onRestore={restoreTask}
          onPurge={purgeTask}
          onSeedDay={seedDayTasks}
          onUpsertNote={saveNote}
          onRemoveNote={removeNote}
          onOpenNotes={openNotesWindow}
          onOpenTrash={openTrashWindow}
          onSync={pullDeskNow}
          syncHint={teamState === 'offline' ? 'Сейчас нет сети — виден сейф с GitHub и список с этого устройства.' : teamState === 'online' ? 'Сейф команды в GitHub плюс живой канал. Нажмите «Подтянуть», если список ещё старый.' : 'Открываю сейф задач и заметок…'}
        />
      )}
      {notesOpen && (
        <NotesDesk
          notes={notes}
          members={members}
          days={days}
          session={session}
          canAct={canAct}
          focusId={noteFocus}
          onClose={() => { setNotesOpen(false); setNoteFocus('') }}
          onUpsert={saveNote}
          onRemove={removeNote}
          onRestore={restoreNote}
          onPurge={purgeNote}
          onToTask={noteToTask}
          onCopy={notify}
          onSync={pullDeskNow}
          syncHint={teamState === 'offline' ? 'Сейчас нет сети — заметки с этого устройства. Когда сеть вернётся, подтянутся общие.' : teamState === 'online' ? 'Общие уже с другого устройства. Личные без входа живут только здесь; после входа едут с вами.' : 'Подключаюсь к общим заметкам…'}
        />
      )}
      {trashOpen && (
        <TrashDesk
          tasks={tasks}
          notes={notes}
          session={session}
          canAct={canAct}
          onClose={() => setTrashOpen(false)}
          onRestoreTask={restoreTask}
          onPurgeTask={purgeTask}
          onRestoreNote={restoreNote}
          onPurgeNote={purgeNote}
          onEmpty={emptyTrash}
        />
      )}
      {isDeveloper && deskOpen && (
        <DeveloperDesk
          pending={pending}
          notices={access.notices}
          relayState={relayState}
          onClose={() => setDeskOpen(false)}
          onConfirm={confirmUser}
          onReject={rejectUser}
          onRefresh={() => syncRelay().then(() => notify('Заявки проверены.')).catch(() => notify('Нет связи с каналом заявок.'))}
          onEnableNotices={enableSystemNotices}
          onDismissNotice={(id) => setAccess((current) => ({ ...current, notices: current.notices.filter((notice) => notice.id !== id) }))}
        />
      )}
      {toast && (
        <div className="fixed left-1/2 top-[76px] sm:top-auto sm:bottom-6 z-[120] flex w-[min(92vw,460px)] -translate-x-1/2 items-start justify-between gap-3 rounded-2xl bg-[#C9A96A] px-4 py-3 text-sm leading-snug text-[#0A0F0B] shadow-xl">
          <p className="min-w-0 flex-1">{toast}</p>
          {undoCount > 0 && <button type="button" onClick={undoLast} className="shrink-0 rounded-full bg-[#0A0F0B] px-3 py-1 text-xs font-semibold text-[#C9A96A]">Убрать</button>}
          <button type="button" aria-label="Закрыть уведомление" onClick={() => setToast('')} className="-mr-1 grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-[#0A0F0B]/15"><X size={16} /></button>
        </div>
      )}

      {(modal === 'instagram' || modal === 'telegram') && (
        <Modal title={modal === 'instagram' ? `Очередь ${FLAGSHIP.instagramHandle}` : `Очередь ${FLAGSHIP.telegramHandle}`} onClose={() => setModal(null)}>
          <p className="mb-3 text-sm text-ink/60">
            {formatLong(dateForDay(day.day))} · {day.title}
          </p>
          <p className="mb-4 whitespace-pre-wrap text-lg leading-relaxed text-ink">{modal === 'instagram' ? `${shownPost(day)}\n\n${day.reelHook}` : shownPost(day)}</p>
          <Button3D className="w-full" onClick={async () => {
            const text = modal === 'instagram' ? `${shownPost(day)}\n\n${day.reelHook}` : shownPost(day)
            await copyText(text)
            window.open(modal === 'instagram' ? FLAGSHIP.instagram : FLAGSHIP.telegram, '_blank', 'noopener')
            notify(modal === 'instagram' ? 'Текст скопирован, открыт профиль KEDR в Instagram.' : 'Текст скопирован, открыт канал KEDR в Telegram.')
          }}>{modal === 'instagram' ? 'Скопировать и открыть Instagram' : 'Скопировать и открыть Telegram'}</Button3D>
        </Modal>
      )}

      {modal === 'project' && (
        <Modal title="Новый проект на этот день" onClose={() => setModal(null)}>
          <form className="space-y-3" onSubmit={(event) => {
            event.preventDefault()
            if (!requireAct() || !projectDraft.title.trim()) return
            patchDay(day.day, { projectTitle: projectDraft.title.trim(), projectChannel: projectDraft.channel, projectNote: projectDraft.note.trim() })
            setModal(null)
            setProjectDraft({ title: '', channel: 'Съёмка', note: '' })
            notify(`Проект привязан к ${formatLong(dateForDay(day.day))}.`)
          }}>
            <p className="text-sm text-ink/60">{formatLong(dateForDay(day.day))} · {day.title}</p>
            <input required value={projectDraft.title} onChange={(event) => setProjectDraft({ ...projectDraft, title: event.target.value })} placeholder="Название" className="w-full rounded-2xl border border-ink/10 bg-card px-3 py-2 text-sm text-ink focus:border-[#C9A96A] focus:outline-none" />
            <select value={projectDraft.channel} onChange={(event) => setProjectDraft({ ...projectDraft, channel: event.target.value })} className="w-full rounded-2xl border border-ink/10 bg-card px-3 py-2 text-sm text-ink">
              <option>Съёмка</option>
              <option>Банкет</option>
              <option>Меню</option>
              <option>Спецпроект</option>
            </select>
            <textarea value={projectDraft.note} onChange={(event) => setProjectDraft({ ...projectDraft, note: event.target.value })} rows={3} placeholder="Что сделать" className="w-full rounded-2xl border border-ink/10 bg-card px-3 py-2 text-sm text-ink focus:border-[#C9A96A] focus:outline-none" />
            <Button3D type="submit" className="w-full">Создать проект</Button3D>
          </form>
        </Modal>
      )}

      {modal === 'day' && (
        <Modal title={`${formatLong(dateForDay(day.day))}. ${day.title}`} onClose={() => setModal(null)}>
          <DayModalBody day={day} onCopy={async (text) => { await copyText(text); notify('Текст поста скопирован.') }} />
        </Modal>
      )}

      {modal === 'audit' && (
        <Modal title="Аудит ресторана по ссылке" icon={<Sparkles className="text-gold" size={18} />} onClose={() => setModal(null)}>
          <p className="mb-3 text-sm text-ink/60">Короткий конспект по адресу, без внешнего разбора сайта.</p>
          <input value={auditUrl} onChange={(event) => setAuditUrl(event.target.value)} className="mb-3 w-full rounded-2xl border border-ink/10 bg-card px-3 py-2 text-sm text-ink focus:border-[#C9A96A] focus:outline-none" />
          <Button3D disabled={auditBusy} onClick={() => {
            setAuditBusy(true)
            window.setTimeout(() => {
              setAuditResult(`Адрес ${auditUrl || 'без ссылки'}: тёмный зал, живой огонь и кухня севера. Для кабинета берём тон KEDR — без капса и без детских смайлов. Меню и цены с сайта не выдумываем.`)
              setAuditBusy(false)
            }, 1200)
          }}>{auditBusy ? 'Смотрим адрес…' : 'Собрать конспект'}</Button3D>
          {auditResult && <p className="mt-4 text-sm leading-relaxed text-ink/80">{auditResult}</p>}
        </Modal>
      )}

      {modal === 'session' && session && (
        <Modal title={session.name} onClose={() => setModal(null)}>
          <p className="text-sm text-ink/70">{session.email}</p>
          <p className="mt-1 text-sm text-gold">{roleLabel(session.role)} · {session.status === 'active' ? 'доступ открыт' : 'ожидает подтверждения'}</p>
          <ProfileEditor key={`${session.email}-${session.name}-${session.role}`} session={session} onSave={saveProfile} />
          <p className="mt-4 text-sm text-ink/70">{session.secretHash ? 'Секретная фраза сохранена в этом кабинете. Её нельзя посмотреть повторно.' : 'Фраза ещё не задана. Придумайте её один раз — по ней восстанавливается пароль.'}</p>
          {!session.secretHash && (
            <form className="mt-3 space-y-3" onSubmit={savePhrase}>
              <input value={phraseDraft} onChange={(event) => setPhraseDraft(event.target.value)} minLength={4} required placeholder="Секретная фраза" className="w-full rounded-2xl border border-white/15 bg-card px-4 py-3 text-sm text-ink outline-none focus:border-[#C9A96A]" />
              <Button3D type="submit" className="w-full">Зафиксировать фразу</Button3D>
            </form>
          )}
          <Button3D tone="ghost" className="mt-5 w-full" onClick={logout}>Выйти</Button3D>
        </Modal>
      )}

      {authMode && (
        <AccessModal
          mode={authMode}
          error={authError}
          busy={authBusy}
          onMode={(next) => { setAuthError(''); setAuthMode(next) }}
          onClose={() => { setAuthMode(null); setAuthError('') }}
          onLogin={login}
          onRegister={register}
          onReset={resetPassword}
          onRequest={requestRecovery}
        />
      )}
    </div>
  )
}
