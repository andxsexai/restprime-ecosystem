const MODES = [
  ['days', 'Дни'],
  ['calendar', 'Календарь'],
  ['year', 'Год'],
]

export default function PlanBoard({ mode, onMode, days, calendar, year }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#C9A96A]">Одна кнопка</p>
          <h2 className="font-display text-3xl italic text-[#F4F0E6]">План, календарь и год</h2>
        </div>
        <div className="flex rounded-full bg-[#121A14] p-1">
          {MODES.map(([id, label]) => (
            <button key={id} type="button" onClick={() => onMode(id)} className={`rounded-full px-4 py-2 text-sm ${mode === id ? 'bg-[#C9A96A] font-semibold text-[#0A0F0B]' : 'text-[#F4F0E6]/70'}`}>{label}</button>
          ))}
        </div>
      </div>
      {mode === 'calendar' ? calendar : mode === 'year' ? year : days}
    </div>
  )
}
