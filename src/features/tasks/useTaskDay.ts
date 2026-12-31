import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '../../api'
import { useAutoRetry } from '../../useAutoRetry'
import { taskApi } from './api'
import { onTasksChangedOutside } from './changes'
import type { Task, TaskSummary } from './types'

const emptySummary = (date: string): TaskSummary => ({ date, total: 0, completed: 0, incomplete: 0, completionPercentage: 0 })

export function taskErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.kind === 'network') return 'Không thể kết nối đến DayTrail. Hãy kiểm tra mạng rồi thử lại.'
    if (error.status === 503) return 'DayTrail đang tạm gián đoạn. Bản nháp của bạn vẫn được giữ; hãy thử lại sau ít phút.'
    if (error.status && error.status >= 500) return 'Máy chủ đang gặp lỗi. Vui lòng thử lại.'
    return error.message
  }
  return 'Đã xảy ra lỗi không mong đợi. Vui lòng thử lại.'
}

export function useTaskDay(date: string, onUnauthorized: () => void) {
  // Opens with what the server gave last time, while the current tasks are on their way.
  const [shownDate, setShownDate] = useState(date)
  const [kept] = useState(() => taskApi.keptDay(date))
  const [tasks, setTasks] = useState<Task[]>(kept?.tasks ?? [])
  const [summary, setSummary] = useState<TaskSummary>(kept?.summary ?? emptySummary(date))
  const [loadedDate, setLoadedDate] = useState(kept ? date : undefined)
  const [loadingDate, setLoadingDate] = useState<string>()
  const [refreshingDate, setRefreshingDate] = useState<string>()
  const [error, setError] = useState<string>()
  if (shownDate !== date) {
    const next = taskApi.keptDay(date)
    setShownDate(date)
    setTasks(next?.tasks ?? [])
    setSummary(next?.summary ?? emptySummary(date))
    setLoadedDate(next ? date : undefined)
    setError(undefined)
  }
  const requestId = useRef(0)
  const controller = useRef<AbortController | undefined>(undefined)

  const load = useCallback(async (showLoading = false, keepError = false) => {
    controller.current?.abort()
    const nextController = new AbortController()
    controller.current = nextController
    const currentRequest = ++requestId.current
    if (showLoading) setLoadingDate(date)
    else setRefreshingDate(date)
    if (!keepError) setError(undefined)
    try {
      const [nextTasks, nextSummary] = await Promise.all([
        taskApi.listAllForDate(date, nextController.signal),
        taskApi.summary(date, nextController.signal),
      ])
      if (nextController.signal.aborted || currentRequest !== requestId.current) return
      setTasks(nextTasks)
      setSummary(nextSummary)
      setLoadedDate(date)
      setError(undefined)
    } catch (loadError: unknown) {
      if (nextController.signal.aborted || currentRequest !== requestId.current) return
      if (loadError instanceof ApiError && loadError.status === 401) {
        onUnauthorized()
        return
      }
      setError(taskErrorMessage(loadError))
    } finally {
      if (!nextController.signal.aborted && currentRequest === requestId.current) {
        setLoadingDate((current) => current === date ? undefined : current)
        setRefreshingDate((current) => current === date ? undefined : current)
      }
    }
  }, [date, onUnauthorized])

  useEffect(() => {
    controller.current?.abort()
    const nextController = new AbortController()
    controller.current = nextController
    const currentRequest = ++requestId.current
    void Promise.all([
      taskApi.listAllForDate(date, nextController.signal),
      taskApi.summary(date, nextController.signal),
    ]).then(([nextTasks, nextSummary]) => {
      if (nextController.signal.aborted || currentRequest !== requestId.current) return
      setTasks(nextTasks)
      setSummary(nextSummary)
      setLoadedDate(date)
      setError(undefined)
    }).catch((loadError: unknown) => {
      if (nextController.signal.aborted || currentRequest !== requestId.current) return
      if (loadError instanceof ApiError && loadError.status === 401) {
        onUnauthorized()
        return
      }
      const last = taskApi.keptDay(date)
      setTasks(last?.tasks ?? [])
      setSummary(last?.summary ?? emptySummary(date))
      setLoadedDate(date)
      setError(taskErrorMessage(loadError))
    })
    return () => {
      requestId.current += 1
      controller.current?.abort()
    }
  }, [date, onUnauthorized])

  useEffect(() => onTasksChangedOutside(() => void load(false)), [load])
  useAutoRetry(error !== undefined, () => void load(false, true))

  const acceptTask = useCallback((task: Task) => {
    setTasks((current) => {
      const withoutTask = current.filter((item) => item.id !== task.id)
      if (task.date !== date) return withoutTask
      return [...withoutTask, task].sort((left, right) => left.startTime.localeCompare(right.startTime) || left.id.localeCompare(right.id))
    })
    void load(false)
  }, [date, load])

  const removeTask = useCallback((taskId: string) => {
    setTasks((current) => current.filter((task) => task.id !== taskId))
    void load(false)
  }, [load])

  return {
    tasks: loadedDate === date ? tasks : [],
    summary: loadedDate === date ? summary : emptySummary(date),
    loading: loadedDate !== date || loadingDate === date,
    refreshing: refreshingDate === date,
    error: loadedDate === date ? error : undefined,
    reload: () => load(true),
    refresh: () => load(false),
    acceptTask,
    removeTask,
  }
}
