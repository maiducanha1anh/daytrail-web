import { apiRequest } from '../../api'
import { keptAnswer } from '../../kept'
import { announceTasksChanged } from './changes'
import type { StopTaskSeriesResponse, Task, TaskListResponse, TaskPlanInput, TaskSeries, TaskSeriesInput, TaskSeriesResponse, TaskSummary, TaskSummaryRangeResponse } from './types'

const listPath = (from: string, to: string, page: number) => `/api/tasks?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&page=${page}&limit=100`
const summaryPath = (date: string) => `/api/tasks/summary?date=${encodeURIComponent(date)}`
const summariesPath = (from: string, to: string) => `/api/tasks/summaries?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`

async function listAll(from: string, to: string, signal?: AbortSignal) {
  const firstPage = await apiRequest<TaskListResponse>(listPath(from, to, 1), { signal })
  const tasks = [...firstPage.tasks]
  for (let page = 2; page <= firstPage.pagination.pages; page += 1) {
    const result = await apiRequest<TaskListResponse>(listPath(from, to, page), { signal })
    tasks.push(...result.tasks)
  }
  return tasks
}

function jsonInit(method: 'POST' | 'PATCH' | 'DELETE', body: unknown, signal?: AbortSignal): RequestInit {
  return {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  }
}

/** Sends a change, then announces it so the phone's reminders can follow. */
async function change<T>(path: string, init: RequestInit, planned = false) {
  const result = await apiRequest<T>(path, init)
  announceTasksChanged(planned)
  return result
}

/** The tasks of a period as the server last gave them, when that was the complete list. */
function keptList(from: string, to: string) {
  const page = keptAnswer<TaskListResponse>(listPath(from, to, 1))
  return page && page.pagination.pages <= 1 ? page.tasks : undefined
}

export const taskApi = {
  keptDay(date: string) {
    const tasks = keptList(date, date)
    const summary = keptAnswer<TaskSummary>(summaryPath(date))
    return tasks && summary ? { summary, tasks } : undefined
  },
  keptSummaries(from: string, to: string) {
    return keptAnswer<TaskSummaryRangeResponse>(summariesPath(from, to))?.summaries
  },
  keptList,
  async listAllForDate(date: string, signal?: AbortSignal) {
    return listAll(date, date, signal)
  },
  listAllForRange(from: string, to: string, signal?: AbortSignal) {
    return listAll(from, to, signal)
  },
  summary(date: string, signal?: AbortSignal) {
    return apiRequest<TaskSummary>(summaryPath(date), { signal })
  },
  summaries(from: string, to: string, signal?: AbortSignal) {
    return apiRequest<TaskSummaryRangeResponse>(summariesPath(from, to), { signal })
  },
  create(date: string, input: TaskPlanInput, signal?: AbortSignal) {
    return change<{ task: Task }>('/api/tasks', jsonInit('POST', { date, ...input }, signal), true)
  },
  createSeries(date: string, input: TaskSeriesInput, signal?: AbortSignal) {
    return change<TaskSeriesResponse>('/api/tasks/series', jsonInit('POST', { date, ...input }, signal), true)
  },
  get(id: string, signal?: AbortSignal) {
    return apiRequest<{ task: Task }>(`/api/tasks/${id}`, { signal })
  },
  series(seriesId: string, signal?: AbortSignal) {
    return apiRequest<{ series: TaskSeries }>(`/api/tasks/series/${seriesId}`, { signal })
  },
  stopSeries(seriesId: string, fromDate: string, signal?: AbortSignal) {
    return change<StopTaskSeriesResponse>(`/api/tasks/series/${seriesId}/stop`, jsonInit('POST', { fromDate }, signal))
  },
  update(id: string, input: Omit<TaskPlanInput, 'repeat'> | { alarm: boolean } | { note: string | null }, signal?: AbortSignal) {
    return change<{ task: Task }>(`/api/tasks/${id}`, jsonInit('PATCH', input, signal))
  },
  move(id: string, date: string, signal?: AbortSignal) {
    return change<{ task: Task }>(`/api/tasks/${id}/date`, jsonInit('PATCH', { date }, signal))
  },
  setCompletion(id: string, completed: boolean, signal?: AbortSignal) {
    return change<{ task: Task }>(`/api/tasks/${id}/completion`, jsonInit('PATCH', { completed }, signal))
  },
  delete(id: string, signal?: AbortSignal) {
    return change<void>(`/api/tasks/${id}`, jsonInit('DELETE', {}, signal))
  },
}
