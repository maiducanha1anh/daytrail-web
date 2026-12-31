import { apiRequest } from '../../api'
import { keepAnswer, keptAnswer } from '../../kept'
import type { Mood } from './moods'

type MoodRange = { moods: { date: string; mood: Mood }[] }
const rangePath = (from: string, to: string) => `/api/moods?${new URLSearchParams({ from, to })}`

export const moodApi = {
  keptRange(from: string, to: string) {
    return keptAnswer<MoodRange>(rangePath(from, to))?.moods
  },
  range(from: string, to: string, signal?: AbortSignal) {
    return apiRequest<MoodRange>(rangePath(from, to), { signal })
  },
  /** Null clears the day's mood. */
  async set(date: string, mood: Mood | null) {
    const result = await apiRequest<{ date: string; mood: Mood | null }>(`/api/moods/${encodeURIComponent(date)}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mood }),
    })
    keepAnswer(rangePath(date, date), { moods: mood ? [{ date, mood }] : [] } satisfies MoodRange)
    return result
  },
}
