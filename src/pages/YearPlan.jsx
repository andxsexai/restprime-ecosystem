import { yearWeeks } from '../lib/yearPlan.js'

export default function YearPlan({ from }) {
  const weeks = yearWeeks(from)
  return (
    <section className="space-y-4">
      <div className="rounded-[28px] border border-white/10 bg-[#121A14] p-5">
        <p className="text-xs uppercase tracking-[0.18em] text-[#C6FF5E]">Год вперёд</p>
        <h2 className="mt-1 font-display text-3xl italic text-[#F4F0E6]">52 недели с сегодняшнего дня</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#7A8580]">Каждая строка — зачем пост на этой неделе. Блюда по-прежнему только из меню зала. Это календарь актуальности, не чужие новости.</p>
      </div>
      <div className="grid gap-2">
        {weeks.map((week) => (
          <article key={week.iso} className={`grid gap-1 rounded-2xl border px-4 py-3 sm:grid-cols-[9rem_1fr_auto] sm:items-center ${week.now ? 'border-[#C6FF5E]/50 bg-[#C6FF5E]/10' : 'border-white/10 bg-[#121A14]'}`}>
            <p className="text-sm text-[#C9A96A]">{week.label}</p>
            <p className="text-sm text-[#F4F0E6]">{week.theme}</p>
            <p className="text-xs text-[#7A8580]">{week.aim}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
