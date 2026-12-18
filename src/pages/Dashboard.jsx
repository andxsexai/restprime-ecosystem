import { FLAGSHIP } from '../data/place.js'
import { shownPost } from '../lib/compose.js'
import { dateForDay, formatLong, formatWeekday } from '../lib/planDates.js'
import StatusButtons, { StatusMark, statusTone, teamNote } from '../components/StatusButtons.jsx'
import GlassCard from '../components/ui/GlassCard.jsx'
import PremiumButton from '../components/ui/PremiumButton.jsx'
import ExtensionBar from '../components/ExtensionBar.jsx'
import RouletteText from '../components/RouletteText.jsx'
import ShiftCard from '../components/ShiftCard.jsx'

export default function Dashboard({
  day, canAct, decisions = [], onPublish, onEdit, onOpenPlan, onOpenChannels, onOpenThree, onOpenCheck, onOpenEvents, onReview, onStatus, onToggleExtension, openTasks = 0, doneTasks = 0,
}) {
  const date = dateForDay(day.day)
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <GlassCard className={`lg:col-span-8 ${statusTone(day.status).ring}`}>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#C9A96A]">Сегодня</p>
          <StatusMark status={day.status} decidedBy={day.decidedBy} />
        </div>
        <h2 className="font-display mt-2 text-4xl italic text-[#F4F0E6]"><RouletteText>Пост этого дня</RouletteText></h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#7A8580]">
          Сначала текст на сегодняшнюю дату, потом статус и Telegram. План с календарём и три дня с переработкой собраны в две кнопки. Вопросы — у помощника справа внизу.
        </p>
        <p className="mt-4 text-sm text-[#C9A96A]">{formatLong(date)} · {formatWeekday(date)}</p>
        {day.hook && <p className="mt-2 text-sm text-[#C6FF5E]">{day.hook}</p>}
        <h3 className="font-display mt-1 text-3xl italic text-[#F4F0E6]"><RouletteText>{day.title}</RouletteText></h3>
        {day.event?.title && <p className="mt-2 text-sm text-[#C6FF5E]">Плюсом сегодня: {day.event.title}. {day.event.hook}</p>}
        <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#F4F0E6]/90">{shownPost(day)}</p>
        {teamNote(day) && <p className={`mt-3 text-sm font-semibold ${statusTone(day.status).text}`}>{teamNote(day)}</p>}
        <div className="mt-4">
          <StatusButtons value={day.status} disabled={!canAct} onChange={(status) => onStatus(day.day, status)} onReview={() => onReview(day)} />
        </div>
        <ExtensionBar day={day} canAct={canAct} onToggle={(id) => onToggleExtension(day.day, id)} />
        <div className="mt-4 flex flex-wrap gap-2">
          <PremiumButton disabled={!canAct} onClick={onPublish}>Скопировать и открыть Telegram</PremiumButton>
          <PremiumButton tone="ghost" onClick={onEdit}>Править текст</PremiumButton>
        </div>
      </GlassCard>
      <GlassCard className="space-y-3 lg:col-span-4">
        <ShiftCard day={day} openTasks={openTasks} doneTasks={doneTasks} />
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#C9A96A]">Куда идти дальше</p>
        <button type="button" onClick={onOpenPlan} className="group block-hover w-full rounded-2xl border border-[#C9A96A]/30 px-4 py-3 text-left">
          <RouletteText className="text-sm font-semibold text-[#F4F0E6]">План</RouletteText>
          <RouletteText className="mt-1 text-xs text-[#7A8580]">Календарь, дни меню и год вперёд</RouletteText>
        </button>
        <button type="button" onClick={onOpenThree} className="group block-hover w-full rounded-2xl border border-[#C6FF5E]/30 px-4 py-3 text-left">
          <RouletteText className="text-sm font-semibold text-[#F4F0E6]">3 дня и переработка</RouletteText>
          <RouletteText className="mt-1 text-xs text-[#7A8580]">Посты, рилсы и лента каналов в одной кнопке</RouletteText>
        </button>
        <button type="button" onClick={onOpenChannels} className="group block-hover w-full rounded-2xl border border-[#C9A96A]/30 px-4 py-3 text-left">
          <RouletteText className="text-sm font-semibold text-[#F4F0E6]">Каналы</RouletteText>
          <RouletteText className="mt-1 text-xs text-[#7A8580]">Московский Telegram за три дня</RouletteText>
        </button>
        <button type="button" onClick={onOpenCheck} className="group block-hover w-full rounded-2xl border border-[#C6FF5E]/30 px-4 py-3 text-left">
          <RouletteText className="text-sm font-semibold text-[#F4F0E6]">Проверка</RouletteText>
          <RouletteText className="mt-1 text-xs text-[#7A8580]">Агент смотрит часы, скидку, чужие цитаты и мероприятия</RouletteText>
        </button>
        <button type="button" onClick={onOpenEvents} className="group block-hover w-full rounded-2xl border border-[#C9A96A]/30 px-4 py-3 text-left">
          <RouletteText className="text-sm font-semibold text-[#F4F0E6]">Мероприятия</RouletteText>
          <RouletteText className="mt-1 text-xs text-[#7A8580]">Что уже стоит в плане плюсом к посту</RouletteText>
        </button>
        {decisions.length > 0 && (
          <div className="rounded-2xl border border-[#7DCE6A]/35 bg-[#7DCE6A]/10 px-4 py-3">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#7DCE6A]">Команда уже закрыла</p>
            {decisions.map((item) => (
              <p key={item.id} className="mt-1 text-xs text-[#F4F0E6]/80">{item.sender}: {item.text}</p>
            ))}
          </div>
        )}
        <a href={FLAGSHIP.site} target="_blank" rel="noreferrer" className="block rounded-2xl border border-white/10 px-4 py-3 text-sm text-[#C9A96A]">Сайт зала · kedr-res.ru</a>
      </GlassCard>
    </div>
  )
}
