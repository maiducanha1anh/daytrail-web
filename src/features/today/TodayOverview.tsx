import { useEffect, useState } from 'react'
import { ApiError } from '../../api'
import { burst, celebrate, haptic } from '../../effects'
import { Trail } from '../../Logo'
import { taskApi } from '../tasks/api'
import { onTasksChanged } from '../tasks/changes'
import { addDays, dateRange, endOfWeek, formatLocalDate, parseLocalDate, startOfWeek } from '../tasks/date'
import type { Task, TaskSummary } from '../tasks/types'
import { taskErrorMessage } from '../tasks/useTaskDay'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

function clock(date: Date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function timeUntil(time: string, now: Date) {
  const [hour, minute] = time.split(':').map(Number)
  const minutes = hour * 60 + minute - now.getHours() * 60 - now.getMinutes()
  const hours = Math.floor(minutes / 60)
  return [hours > 0 && `${hours} giờ`, minutes % 60 > 0 && `${minutes % 60} phút`].filter(Boolean).join(' ')
}

/** The week at a glance; a day opens in the calendar. */
function WeekStrip({ date, onOpenDay, onUnauthorized }: { date: string; onOpenDay: (date: string) => void; onUnauthorized: () => void }) {
  const from = startOfWeek(date)
  const [summaries, setSummaries] = useState<TaskSummary[]>(() => taskApi.keptSummaries(from, endOfWeek(from)) ?? [])

  useEffect(() => {
    let controller: AbortController | undefined
    const load = () => {
      controller?.abort()
      const current = new AbortController()
      controller = current
      taskApi.summaries(from, endOfWeek(from), current.signal).then((result) => setSummaries(result.summaries)).catch((error: unknown) => {
        // The task list below reports connection problems; here the days simply show no progress.
        if (!current.signal.aborted && error instanceof ApiError && error.status === 401) onUnauthorized()
      })
    }
    load()
    const stop = onTasksChanged(load)
    return () => { stop(); controller?.abort() }
  }, [from, onUnauthorized])

  return <div className="week-strip" role="group" aria-label="Tuần này">{dateRange(from, addDays(from, 6)).map((day, index) => {
    const summary = summaries.find((item) => item.date === day)
    return <button key={day} type="button" className={day === date ? 'today' : ''} aria-current={day === date ? 'date' : undefined} aria-label={`${formatLocalDate(day)}${summary?.total ? `, xong ${summary.completed}/${summary.total} việc` : ''}`} onClick={() => onOpenDay(day)}>
      <span>{WEEKDAYS[index]}</span><strong>{parseLocalDate(day)?.getDate()}</strong>
      <span className={`week-strip-progress ${summary?.total ? '' : 'empty'}`}><i style={{ width: `${summary?.completionPercentage ?? 0}%` }} /></span>
    </button>
  })}</div>
}

function NextTask({ acceptTask, failed, loading, onUnauthorized, tasks }: { acceptTask: (task: Task) => void; failed: boolean; loading: boolean; onUnauthorized: () => void; tasks: Task[] }) {
  const [now, setNow] = useState(() => new Date())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  const time = clock(now)
  const left = tasks.filter((task) => !task.completed)
  const running = left.find((task) => task.startTime <= time && time < task.endTime)
  const task = running ?? left.find((item) => item.startTime > time)
  const late = left.filter((item) => item.endTime <= time).length

  async function complete(done: Task, button: HTMLElement) {
    setSaving(true)
    setError(undefined)
    try {
      burst(button)
      acceptTask((await taskApi.setCompletion(done.id, true)).task)
      if (tasks.length > 1 && left.every((item) => item.id === done.id)) celebrate()
      else haptic('done')
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError(taskErrorMessage(caught))
    } finally {
      setSaving(false)
    }
  }

  return <section className="next-task" aria-label="Việc tiếp theo" aria-busy={loading}>
    <svg className="next-task-art" viewBox="0 0 64 64" aria-hidden="true"><circle cx="41" cy="22" r="8.5" fill="#f2b84b" /><Trail /></svg>
    {!loading && failed && tasks.length === 0 && <div><p>Chưa có kết nối</p><h2>Chưa tải được công việc</h2><p>Bạn vẫn viết nhật ký được ở bên dưới.</p></div>}
    {!loading && !(failed && tasks.length === 0) && (task ? <div>
      <p>{running ? `Đang diễn ra, còn ${timeUntil(task.endTime, now)}` : `Tiếp theo, sau ${timeUntil(task.startTime, now)}`}</p>
      <h2>{task.name}</h2>
      <p>{task.startTime} đến {task.endTime}{task.group ? ` · ${task.group}` : ''}</p>
      <button type="button" disabled={saving} onClick={(event) => void complete(task, event.currentTarget)}>{saving ? 'Đang lưu…' : 'Xong việc này'}</button>
    </div> : <div>
      <p>{tasks.length === 0 ? 'Một ngày còn trống' : late > 0 ? 'Đã hết giờ dự kiến' : 'Hôm nay trọn vẹn'}</p>
      <h2>{tasks.length === 0 ? 'Bạn muốn làm gì hôm nay?' : late > 0 ? `Còn ${late} việc chưa xong` : 'Bạn đã xong mọi việc'}</h2>
      <p>{tasks.length === 0 ? 'Thêm một việc nhỏ để bắt đầu.' : late > 0 ? 'Đánh dấu xong hoặc dời sang ngày khác.' : 'Dành một phút viết nhật ký nhé.'}</p>
    </div>)}
    {error && <p className="next-task-error" role="alert">{error}</p>}
  </section>
}

export function TodayOverview({ acceptTask, date, failed, loading, onOpenDay, onUnauthorized, tasks }: {
  acceptTask: (task: Task) => void
  date: string
  failed: boolean
  loading: boolean
  onOpenDay: (date: string) => void
  onUnauthorized: () => void
  tasks: Task[]
}) {
  return <div className="today-overview">
    <NextTask acceptTask={acceptTask} failed={failed} loading={loading} onUnauthorized={onUnauthorized} tasks={tasks} />
    <WeekStrip date={date} onOpenDay={onOpenDay} onUnauthorized={onUnauthorized} />
  </div>
}
