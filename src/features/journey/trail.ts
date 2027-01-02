import type { Mood } from '../moods/moods'
import { addDays } from '../tasks/date'
import type { TaskSummary } from '../tasks/types'
import type { JourneyDayCard } from './types'

// The month as a path through a landscape. Everything on it is worked out from what the day already holds,
// so nothing extra is stored and an old month looks the same every time it is opened.

export type TrailDay = {
  allDone: boolean
  card?: JourneyDayCard
  completed: number
  date: string
  /** Something found on the way, on the day it was reached. */
  find?: Find
  /** Anything at all was kept or done on this day. */
  lived: boolean
  mood?: Mood
  total: number
}

export type Find = { days: number; kind: 'balloon' | 'bridge' | 'house' | 'lighthouse' | 'rainbow'; name: string }

/** Counted over the whole month, never in a row: a missed day takes nothing away. */
export const finds: Find[] = [
  { days: 3, kind: 'bridge', name: 'Cầu gỗ' },
  { days: 7, kind: 'house', name: 'Ngôi nhà nhỏ' },
  { days: 14, kind: 'balloon', name: 'Khinh khí cầu' },
  { days: 21, kind: 'lighthouse', name: 'Ngọn hải đăng' },
  { days: 28, kind: 'rainbow', name: 'Cầu vồng' },
]

export function trailDays(first: string, length: number, cards: JourneyDayCard[], summaries: TaskSummary[], moods: Map<string, Mood> | undefined): TrailDay[] {
  const cardOf = new Map(cards.map((card) => [card.date, card]))
  const summaryOf = new Map(summaries.map((summary) => [summary.date, summary]))
  let livedDays = 0
  return Array.from({ length }, (_, index) => {
    const date = addDays(first, index)
    const card = cardOf.get(date)
    const { completed = 0, total = 0 } = summaryOf.get(date) ?? {}
    const mood = moods?.get(date)
    const lived = Boolean(card) || Boolean(mood) || completed > 0
    if (lived) livedDays += 1
    return { allDone: total > 0 && completed === total, card, completed, date, find: lived ? finds.find((item) => item.days === livedDays) : undefined, lived, mood, total }
  })
}

export type Point = { x: number; y: number }
export const TRAIL_WIDTH = 360
const TOP = 138
const ROW = 92
const SIDE = 34

/** The path runs to the right, turns, and comes back, like a walk up a hill seen from above. */
export function trailShape(count: number, columns: number) {
  const width = columns > 7 ? TRAIL_WIDTH * 2 : TRAIL_WIDTH
  const rows = Math.ceil(count / columns)
  const step = (width - SIDE * 2) / (columns - 1)
  const stops: Point[] = Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns)
    const column = index % columns
    return { x: SIDE + (row % 2 === 0 ? column : columns - 1 - column) * step, y: TOP + row * ROW + Math.sin(index * 1.9) * 7 }
  })
  return { columns, height: TOP + (rows - 1) * ROW + 46, stops, width }
}

/** A soft line through the first `count` stops. */
export function trailLine(stops: Point[], count: number, columns: number) {
  const round = (value: number) => Math.round(value * 10) / 10
  return stops.slice(0, count).map((point, index) => {
    const before = stops[index - 1]
    if (!before) return `M${round(point.x)} ${round(point.y)}`
    if (index % columns === 0) {
      // The turn at the end of a row.
      const out = before.x + (before.x > SIDE + 1 ? 30 : -30)
      return `C${round(out)} ${round(before.y + 8)} ${round(out)} ${round(point.y - 8)} ${round(point.x)} ${round(point.y)}`
    }
    const middle = round((before.x + point.x) / 2)
    return `C${middle} ${round(before.y)} ${middle} ${round(point.y)} ${round(point.x)} ${round(point.y)}`
  }).join('')
}
