import { apiRequest } from '../../api'
import type { Mood } from './moods'

export const moodApi = {
  range(from: string, to: string, signal?: AbortSignal) {
    return apiRequest<{ moods: { date: string; mood: Mood }[] }>(`/api/moods?${new URLSearchParams({ from, to })}`, { signal })
  },
  /** Null clears the day's mood. */
  set(date: string, mood: Mood | null) {
    return apiRequest<{ date: string; mood: Mood | null }>(`/api/moods/${encodeURIComponent(date)}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mood }),
    })
  },
}
