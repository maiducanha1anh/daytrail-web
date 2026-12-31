import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError } from '../../api'
import { useAutoRetry } from '../../useAutoRetry'
import { taskApi } from '../tasks/api'
import { taskErrorMessage } from '../tasks/useTaskDay'
import type { Task, TaskSummary } from '../tasks/types'

export function useCalendarRange(from: string, to: string, includeTasks: boolean, revision: number, onUnauthorized: () => void) {
  const [data, setData] = useState<{ range: string; summaries: TaskSummary[]; tasks: Task[] }>()
  const [loadingKey, setLoadingKey] = useState<string>()
  const [error, setError] = useState<string>()
  const requestId = useRef(0)
  const controller = useRef<AbortController | undefined>(undefined)
  const range = `${from}:${to}:${includeTasks ? 'tasks' : 'summary'}`
  const key = `${range}:${revision}`
  // What was there before stays visible while a change is being read again.
  const kept = useMemo(() => {
    const summaries = taskApi.keptSummaries(from, to)
    const tasks = includeTasks ? taskApi.keptList(from, to) : []
    return summaries && tasks ? { summaries, tasks } : undefined
  }, [from, includeTasks, to])
  const current = data?.range === range ? data : kept

  const load = useCallback((keepError = false) => {
    controller.current?.abort()
    const nextController = new AbortController()
    controller.current = nextController
    const currentRequest = ++requestId.current
    setLoadingKey(key)
    if (!keepError) setError(undefined)
    void Promise.all([
      taskApi.summaries(from, to, nextController.signal),
      includeTasks ? taskApi.listAllForRange(from, to, nextController.signal) : Promise.resolve([] as Task[]),
    ]).then(([summaryResult, tasks]) => {
      if (nextController.signal.aborted || currentRequest !== requestId.current) return
      setData({ range, summaries: summaryResult.summaries, tasks })
      setError(undefined)
    }).catch((loadError: unknown) => {
      if (nextController.signal.aborted || currentRequest !== requestId.current) return
      if (loadError instanceof ApiError && loadError.status === 401) {
        onUnauthorized()
        return
      }
      setError(taskErrorMessage(loadError))
    }).finally(() => {
      if (!nextController.signal.aborted && currentRequest === requestId.current) setLoadingKey(undefined)
    })
  }, [from, includeTasks, key, onUnauthorized, range, to])

  useEffect(() => {
    const timer = window.setTimeout(load, 0)
    return () => {
      window.clearTimeout(timer)
      requestId.current += 1
      controller.current?.abort()
    }
  }, [load])

  useAutoRetry(error !== undefined, () => load(true))

  return {
    summaries: current?.summaries ?? [],
    tasks: current?.tasks ?? [],
    loading: !current && (loadingKey === key || !error),
    error,
    reload: () => load(),
  }
}
