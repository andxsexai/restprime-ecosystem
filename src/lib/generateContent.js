import { contentPlan } from '../data/contentPlan.js'
import { PLAN_START, formatLong, isoDate, planDayForDate } from './planDates.js'
import { CONTACT_LINES, RUBRICS, capital, composePost, seasonDay } from './writer.js'
import { rebuildPost } from './rebuild.js'

export { RUBRICS }

const FOOTER = [CONTACT_LINES.address, CONTACT_LINES.hours, CONTACT_LINES.phones].join('\n')

export function generateTelegramPost(rubricId, day) {
  return `${composePost(day, { rubric: rubricId })}\n\n${FOOTER}`
}

export function adaptSourceToToday(day, sourceText) {
  return rebuildPost(day, { sourceText, variant: 1 }).text
}

export function generateInfinitePlan(startDate = isoDate(PLAN_START), limit = 365) {
  const [year, month, day] = String(startDate).split('-').map(Number)
  const start = new Date(year, month - 1, day)
  if (Number.isNaN(start.getTime())) return []
  const used = new Set()

  return Array.from({ length: limit }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    if (index % 30 === 0) used.clear()
    const dayNumber = planDayForDate(date) || index + 1
    const live = dayNumber <= contentPlan.length
    const rubric = RUBRICS[index % RUBRICS.length]
    const source = live ? contentPlan[dayNumber - 1] : { ...seasonDay(date, index), day: dayNumber }
    const scene = source.scene
    return {
      id: isoDate(date),
      date: isoDate(date),
      label: formatLong(date),
      dayNumber,
      type: dayNumber % 5 === 0 ? 'reel' : 'post',
      rubric: rubric.title,
      rubricId: rubric.id,
      title: source.title,
      hook: live ? (source.hook || source.reelHook) : `${capital(scene)}.`,
      scene,
      dish: source.dish,
      margin: source.margin,
      pillar: source.pillar,
      draft: `${live && source.postText ? source.postText : composePost({ ...source, day: dayNumber }, { date, used, variant: index % 8 })}\n\n${FOOTER}`,
      status: live ? 'plan' : 'draft',
      inCabinet: live,
    }
  })
}

export function planStartsOn() {
  return isoDate(PLAN_START)
}

export function dayOnDate(days, date) {
  const todayNumber = planDayForDate(date)
  const hit = (days || []).find((item) => item.day === todayNumber)
  if (hit || !todayNumber) return hit || days?.[0] || null
  const source = seasonDay(date, todayNumber)
  const postText = composePost({ ...source, day: todayNumber }, { date, variant: todayNumber % 8 })
  return {
    day: todayNumber,
    status: 'review',
    title: source.title,
    hook: postText.split('\n\n')[0] || source.title,
    scene: source.scene,
    dish: source.dish,
    margin: source.margin,
    pillar: source.pillar,
    postText,
    rubric: 'sense',
    funnel: 'offer',
    hookType: 'emotion',
    seasonal: true,
  }
}
