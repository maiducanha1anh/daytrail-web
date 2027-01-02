import { moods, type Mood } from '../moods/moods'
import type { TrailDay } from './trail'

export type Scene =
  | { kind: 'day'; day: TrailDay }
  | { kind: 'end'; done: number; journals: number; photos: number }
  | { kind: 'gate' }
  | { kind: 'mood'; counts: { days: number; label: string; mood: Mood }[] }

const MAX_DAYS = 7

/** Days that say the most come first: marked ones, then those with a photo and words. */
function weight({ card }: TrailDay) {
  if (!card) return 0
  return (card.highlight ? 8 : 0) + (card.images.length > 0 ? 3 : 0) + (card.excerpt ? 2 : 0) + Math.min(2, card.imageCount / 3)
}

/** The month told in a few scenes, in the order in which it was lived. */
export function scenesOf(days: TrailDay[] | undefined): Scene[] {
  if (!days) return [{ kind: 'gate' }]
  const told = days.filter((day) => day.card && (day.card.images.length > 0 || day.card.excerpt))
    .sort((left, right) => weight(right) - weight(left) || left.date.localeCompare(right.date))
    .slice(0, MAX_DAYS)
    .sort((left, right) => left.date.localeCompare(right.date))
  const counts = moods.map((item) => ({ ...item, days: days.filter((day) => day.mood === item.mood).length })).filter((item) => item.days > 0)
  return [
    { kind: 'gate' },
    ...told.map((day) => ({ kind: 'day' as const, day })),
    ...(counts.length > 0 ? [{ kind: 'mood' as const, counts }] : []),
    {
      kind: 'end',
      done: days.reduce((sum, day) => sum + day.completed, 0),
      journals: days.filter((day) => day.card?.journalId).length,
      photos: days.reduce((sum, day) => sum + (day.card?.imageCount ?? 0), 0),
    },
  ]
}
