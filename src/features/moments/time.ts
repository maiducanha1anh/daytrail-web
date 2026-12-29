import { toLocalDateKey } from '../tasks/date'

/** The time a photo was saved, or undefined when it was added to its day later on. */
export function momentTime(value: string, date: string) {
  const saved = new Date(value)
  return toLocalDateKey(saved) === date ? saved.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : undefined
}
