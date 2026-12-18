export default function AheadBoard({ mode, onMode, three, rework }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#C6FF5E]">Одна кнопка</p>
          <h2 className="font-display text-3xl italic text-[#F4F0E6]">3 дня и переработка</h2>
          <p className="mt-1 max-w-2xl text-sm text-[#7A8580]">Сначала ближайшие трое суток: посты и рилсы рядом. Переработка ленты — вторая вкладка, чтобы не искать её в меню.</p>
        </div>
        <div className="flex rounded-full bg-[#121A14] p-1">
          {[['three', '3 дня'], ['rework', 'Переработка']].map(([id, label]) => (
            <button key={id} type="button" onClick={() => onMode(id)} className={`rounded-full px-4 py-2 text-sm ${mode === id ? 'bg-[#C6FF5E] font-semibold text-[#0A0F0B]' : 'text-[#F4F0E6]/70'}`}>{label}</button>
          ))}
        </div>
      </div>
      {mode === 'rework' ? rework : three}
    </div>
  )
}
