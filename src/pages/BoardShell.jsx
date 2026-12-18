export default function BoardShell({ board, onBack }) {
  return (
    <section className="rounded-[28px] border border-[#C9A96A]/25 bg-[#121A14] p-6">
      <p className="text-xs uppercase tracking-[0.18em] text-[#C9A96A]">Свой дашборд</p>
      <h2 className="mt-2 font-display text-4xl italic text-[#F4F0E6]">{board.title}</h2>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#F4F0E6]/75">{board.note || 'Пустой стол. Задачи, заметки и помощник общие с KEDR — дашборд только переключает вид, не плодит вторую базу.'}</p>
      <button type="button" onClick={onBack} className="mt-5 rounded-full bg-[#C9A96A] px-4 py-2 text-sm font-semibold text-[#0A0F0B]">Вернуться в KEDR</button>
    </section>
  )
}
