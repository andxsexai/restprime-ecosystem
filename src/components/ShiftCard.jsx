export default function ShiftCard({ day, openTasks, doneTasks }) {
  const agreed = day?.status === 'agreed' || day?.status === 'approved'
  const checks = [
    { id: 'status', label: agreed ? 'День согласован' : 'Поставить статус дня', done: agreed, score: 40 },
    { id: 'task', label: doneTasks > 0 ? `Закрыто задач: ${doneTasks}` : 'Закрыть хотя бы одну задачу', done: doneTasks > 0, score: 30 },
    { id: 'queue', label: openTasks === 0 ? 'Очередь задач пуста' : `В очереди задач: ${openTasks}`, done: openTasks === 0 && doneTasks > 0, score: 30 },
  ]
  const score = checks.reduce((sum, item) => sum + (item.done ? item.score : 0), 0)
  return (
    <div className="rounded-2xl border border-[#C6FF5E]/30 bg-[#C6FF5E]/10 px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] uppercase tracking-[0.16em] text-[#C6FF5E]">Смена · качество</p>
        <p className="font-display text-2xl italic text-[#F4F0E6]">{score}</p>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-[#F4F0E6]/70">Баллы только за целевые действия: статус дня, закрытая задача, пустая очередь. Просмотры сюда не входят.</p>
      <ul className="mt-2 space-y-1">
        {checks.map((item) => (
          <li key={item.id} className="text-xs text-[#F4F0E6]/80">{item.done ? '●' : '○'} {item.label}</li>
        ))}
      </ul>
    </div>
  )
}
