import { useState } from 'react'
import { Sparkles, X } from 'lucide-react'
import { askAssistant } from '../lib/assistant.js'

export default function AssistantDock({ day, date }) {
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [log, setLog] = useState([
    { role: 'agent', text: 'Я рядом с кабинетом. Спросите про пост дня, часы, план, три дня или B2B.' },
  ])

  function send(event) {
    event.preventDefault()
    const text = question.trim()
    if (!text) return
    const reply = askAssistant(text, { day, date })
    setLog((current) => [...current, { role: 'you', text }, { role: 'agent', text: reply }].slice(-12))
    setQuestion('')
  }

  return (
    <div className="fixed bottom-4 right-4 z-[120] flex flex-col items-end gap-2">
      {open && (
        <section className="flex max-h-[70vh] w-[min(100vw-2rem,22rem)] flex-col rounded-[24px] border border-[#C9A96A]/30 bg-[#0A0F0B]/95 p-4 shadow-2xl backdrop-blur-md">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs uppercase tracking-[0.16em] text-[#C6FF5E]">Помощник</p>
            <button type="button" onClick={() => setOpen(false)} className="text-[#7A8580]" aria-label="Закрыть помощника"><X size={16} /></button>
          </div>
          <div className="mb-3 flex-1 space-y-2 overflow-y-auto pr-1">
            {log.map((item, index) => (
              <p key={`${item.role}-${index}`} className={`whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed ${item.role === 'you' ? 'bg-[#C9A96A]/15 text-[#F4F0E6]' : 'bg-white/5 text-[#F4F0E6]/85'}`}>{item.text}</p>
            ))}
          </div>
          <form onSubmit={send} className="flex gap-2">
            <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Спросить про кабинет" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#121A14] px-3 py-2 text-sm text-[#F4F0E6] outline-none" />
            <button type="submit" className="rounded-xl bg-[#C6FF5E] px-3 py-2 text-sm font-semibold text-[#0A0F0B]">Ок</button>
          </form>
        </section>
      )}
      <button type="button" onClick={() => setOpen((value) => !value)} className="inline-flex items-center gap-2 rounded-full bg-[#C6FF5E] px-4 py-3 text-sm font-semibold text-[#0A0F0B] shadow-lg">
        <Sparkles size={16} /> Помощник
      </button>
    </div>
  )
}
