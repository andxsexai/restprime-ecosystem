import { useState } from 'react'
import { copyText } from '../lib/clipboard.js'

const SECTIONS = [
  { id: 'gap', title: 'Чего не хватает' },
  { id: 'plan', title: 'План' },
  { id: 'field', title: 'Выезды' },
  { id: 'club', title: 'Свои в лесу' },
]

const VISIT = 'Добрый день! Мы ваши соседи из леса — ресторан «Кедр» в Зайцево, Сосновая, 3. Привезли комплимент от шефа для руководителя, чтобы вы знали, где тихо провести встречу или закрыть зал под команду без московских пробок. Будем рады: +7 (929) 979-53-54'

const DELIVERY = 'Сет «Кедр у вашего камина»: тёплое горячее, хлеб, морс и свеча в крафтовой коробке. Привезём по Зайцево и соседним посёлкам. Заказ: +7 (929) 979-53-54'

function Card({ kicker, title, children }) {
  return (
    <article className="rounded-[24px] border border-[#C9A96A]/25 bg-[#121A14] p-5">
      <p className="text-[11px] uppercase tracking-[0.16em] text-[#C9A96A]">{kicker}</p>
      <h3 className="mt-2 font-display text-2xl italic text-[#F4F0E6]">{title}</h3>
      <div className="mt-3 space-y-2 text-sm leading-relaxed text-[#F4F0E6]/80">{children}</div>
    </article>
  )
}

export default function B2bDesk({ onCopy }) {
  const [section, setSection] = useState('gap')
  async function copy(text) {
    await copyText(text)
    onCopy?.('Текст B2B скопирован.')
  }
  return (
    <section className="space-y-5">
      <div className="rounded-[28px] border border-[#C9A96A]/25 bg-[#121A14] p-5 sm:p-6">
        <p className="text-xs uppercase tracking-[0.18em] text-[#C9A96A]">Отдельный дашборд</p>
        <h2 className="mt-1 font-display text-4xl italic text-[#F4F0E6]">B2B · зал для своих команд</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#7A8580]">
          Это второй стол кабинета: корпоративы, выезды к соседям в радиусе 15 км и клуб. Контент зала, задачи и заметки остаются в KEDR. Цены пакетов ниже — черновик для утверждения, не позиция из меню зала.
        </p>
        <div className="mt-4 flex gap-2 overflow-x-auto">
          {SECTIONS.map((item) => (
            <button key={item.id} type="button" onClick={() => setSection(item.id)} className={`shrink-0 rounded-full px-4 py-2 text-sm ${section === item.id ? 'bg-[#C9A96A] font-semibold text-[#0A0F0B]' : 'border border-white/15 text-[#F4F0E6]'}`}>{item.title}</button>
          ))}
        </div>
      </div>
      {section === 'gap' && (
        <div className="grid gap-3 lg:grid-cols-3">
          <Card kicker="Пробел" title="Органики мало">Зал в лесу не наполняется только лентой. Нужны карты, прямой запрос «корпоратив за городом» и живой визит, а не ещё один пост.</Card>
          <Card kicker="Пробел" title="Соседи не знают зал">Одинцово, Лесной Городок, Сколково и Рублёвка в 10–15 минутах. Офисы, клиники и посёлки не видят камин, пока к ним не приехали.</Card>
          <Card kicker="Пробел" title="Смета в два клика">Организатору нужна понятная сумма без скрытых сборов. Пара хочет тишину. Маме с ребёнком — спокойный зал. Один лид-магнит на всех не работает.</Card>
        </div>
      )}
      {section === 'plan' && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Card kicker="До праздников" title="Три пакета, без мелкого шрифта">
            <p>Черновик на персону: 4 500 ₽, 6 000 ₽, 8 000 ₽. Утвердить с кухней до публикации. В пост зала эти цифры не ставим, пока их нет в карте.</p>
            <p>Фокус недели: закрытые столы команд, а не распродажа.</p>
          </Card>
          <Card kicker="После 9 января" title="Вернуть людей в будни">
            <p>Считать отдельно: кто пришёл с карт, кто с выезда, кто вернулся по клубу. Пост каникул ведёт на повторный обед, не на «ещё один банкет».</p>
          </Card>
        </div>
      )}
      {section === 'field' && (
        <div className="grid gap-3 lg:grid-cols-2">
          <Card kicker="Модуль А" title="Выезд с боксом">
            <p>Сначала автодилеры на Минском и Можайском, частные клиники Одинцово, управляющие посёлков, фитнес. Бокс: копчёная груша или паштет, хвойный чай, карточка телефона, сертификат на ужин-знакомство.</p>
            <button type="button" onClick={() => copy(VISIT)} className="rounded-xl bg-[#C9A96A] px-4 py-2 text-sm font-semibold text-[#0A0F0B]">Скопировать скрипт визита</button>
          </Card>
          <Card kicker="Модуль Б" title="Кедр у вашего камина">
            <p>Зона до 7 км — от 3 500 ₽, 7–15 км — от 5 500 ₽. В пакет кладём открытку с приглашением в зал в будни. Это мостик из дома обратно за стол.</p>
            <button type="button" onClick={() => copy(DELIVERY)} className="rounded-xl bg-[#C9A96A] px-4 py-2 text-sm font-semibold text-[#0A0F0B]">Скопировать оффер доставки</button>
          </Card>
        </div>
      )}
      {section === 'club' && (
        <Card kicker="Модуль В" title="Клуб «Свои в лесу»">
          <p>Гость леса — старт, кэшбэк 5%. Друг дома — от 30 000 ₽, кэшбэк 10% и доставка. Хранитель очага — от 100 000 ₽ или банкет, стол у камина и закрытые дегустации. Скидку 50% не обещаем.</p>
          <p>Рефералка внутри посёлка: друг получает 1 000 ₽ на первый ужин, пригласивший — 1 500 ₽ после его счёта.</p>
        </Card>
      )}
    </section>
  )
}
