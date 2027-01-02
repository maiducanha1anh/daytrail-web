import { formatter, toLocalDateKey } from '../tasks/date'

const TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' }

/** The time a photo was saved, or undefined when it was added to its day later on. */
export function momentTime(value: string, date: string) {
  const saved = new Date(value)
  return toLocalDateKey(saved) === date ? formatter(TIME).format(saved) : undefined
}
