import { apiRequest } from '../../api'
import { keepAnswer, keptAnswer } from '../../kept'
import type { JournalResponse } from './types'

function jsonInit(method: 'PUT' | 'DELETE', body: unknown, signal?: AbortSignal): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  }
}

const dayPath = (date: string) => `/api/journals/${encodeURIComponent(date)}`

export const journalApi = {
  kept(date: string) {
    return keptAnswer<JournalResponse>(dayPath(date))?.journal
  },
  get(date: string, signal?: AbortSignal) {
    return apiRequest<JournalResponse>(dayPath(date), { signal })
  },
  async save(date: string, content: string, version: number | null, signal?: AbortSignal) {
    const result = await apiRequest<JournalResponse>(dayPath(date), jsonInit('PUT', { content, version }, signal))
    keepAnswer(dayPath(date), result)
    return result
  },
  async delete(date: string, version: number, signal?: AbortSignal) {
    await apiRequest<void>(dayPath(date), jsonInit('DELETE', { version }, signal))
    keepAnswer(dayPath(date), { journal: null } satisfies JournalResponse)
  },
}
