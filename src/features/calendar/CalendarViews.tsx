import { useMemo, useRef, useState } from 'react'
import type { GuardRegistrar } from '../../navigation'
import { calm, useSlideIn } from '../../motion'
import { JournalEditor } from '../journals/JournalEditor'
import { PrivateImage } from '../media/PrivateImage'
import { MonthMoods } from '../moods/MonthMoods'
import { MoodFace } from '../moods/MoodFace'
import { moodLabel } from '../moods/moods'
import { useMonthMoods } from '../moods/useMonthMoods'
import { DayPhotos } from '../moments/DayPhotos'
import { useDayCovers } from '../moments/useDayCovers'
import { useWaiting } from '../moments/useWaiting'
import { TaskCollection } from '../tasks/TaskCollection'
import { TaskDialogs } from '../tasks/TaskDialogs'
import { dateRange, formatLocalDate, monthCells, monthLabel } from '../tasks/date'
import type { useTaskDay } from '../tasks/useTaskDay'
import type { Task, TaskSummary } from '../tasks/types'

type TaskDayState = ReturnType<typeof useTaskDay>

const weekDays = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật']
const monthWeekDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const repeatLabel = { daily: 'Hằng ngày', weekly: 'Hằng tuần', monthly: 'Hằng tháng' } as const

function summaryMap(summaries: TaskSummary[]) {
  return new Map(summaries.map((summary) => [summary.date, summary]))
}

function RangeFeedback({ error, loading, onRetry }: { error?: string; loading: boolean; onRetry: () => void }) {
  if (error) return <div className="load-error" role="alert"><p>{error}</p><button className="secondary-button" type="button" onClick={onRetry}>Thử lại</button></div>
  if (loading) return <div className="loading-block calendar-loading" aria-live="polite" aria-busy="true"><span className="spinner" aria-hidden="true" /><span>Đang tải dữ liệu lịch…</span></div>
  return null
}

function SummaryCards({ summary }: { summary: TaskSummary }) {
  if (summary.total === 0) return <div className="summary-empty"><strong>Ngày này chưa có công việc.</strong><span>Ngày trống không được tính là hoàn thành 100%.</span></div>
  return <div className="summary-grid">
    <div><span>Tổng số</span><strong>{summary.total}</strong></div>
    <div><span>Đã hoàn thành</span><strong>{summary.completed}</strong></div>
    <div><span>Chưa làm</span><strong>{summary.incomplete}</strong></div>
    <div className="progress-summary"><span>Tiến độ</span><strong>{summary.completionPercentage}%</strong><div className="progress-track" aria-label={`${summary.completionPercentage}% hoàn thành`}><span style={{ transform: `translateX(${summary.completionPercentage - 100}%)` }} /></div></div>
  </div>
}

export function YearView({ error, loading, onOpenMonth, onRetry, summaries, year }: {
  error?: string
  loading: boolean
  onOpenMonth: (month: number) => void
  onRetry: () => void
  summaries: TaskSummary[]
  year: number
}) {
  const months = useMemo(() => Array.from({ length: 12 }, (_, month) => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`
    const monthSummaries = summaries.filter((summary) => summary.date.startsWith(prefix))
    const total = monthSummaries.reduce((sum, summary) => sum + summary.total, 0)
    const completed = monthSummaries.reduce((sum, summary) => sum + summary.completed, 0)
    return { month, total, completed, percentage: total === 0 ? 0 : Math.round((completed / total) * 100) }
  }), [summaries, year])

  return <section className="content-card calendar-main-view" aria-labelledby="year-view-title">
    <h2 className="sr-only" id="year-view-title">Tổng quan năm {year}</h2>
    <RangeFeedback error={error} loading={loading} onRetry={onRetry} />
    {!loading && (!error || summaries.length > 0) && <div className="year-grid">{months.map((item) => <button key={item.month} type="button" className="year-month-card" onClick={() => onOpenMonth(item.month)}>
      <span>Tháng {item.month + 1}</span>
      {item.total === 0 ? <strong>Chưa có việc</strong> : <><strong>{item.total} công việc</strong><small>{item.completed}/{item.total} hoàn thành · {item.percentage}%</small><span className="month-progress"><i style={{ width: `${item.percentage}%` }} /></span></>}
    </button>)}</div>}
  </section>
}

export function MonthView({ acceptTask, error, loading, onOpenDay, onPhotosChanged, onRetry, onSelectDate, onSeriesChanged, onUnauthorized, photoRevision, registerNavigationGuard, removeTask, selectedDate, summaries, taskDay, today, year, month }: {
  acceptTask: (task: Task) => void
  error?: string
  loading: boolean
  month: number
  onOpenDay: () => void
  onPhotosChanged: () => void
  onRetry: () => void
  onSelectDate: (date: string) => void
  onSeriesChanged: () => void
  onUnauthorized: () => void
  photoRevision: string
  registerNavigationGuard: GuardRegistrar
  removeTask: (id: string) => void
  selectedDate: string
  summaries: TaskSummary[]
  taskDay: TaskDayState
  today: string
  year: number
}) {
  const cells = useMemo(() => {
    const all = monthCells(year, month)
    // Leave out a last week that belongs entirely to the next month.
    return all.slice(35).some((cell) => cell.inMonth) ? all : all.slice(0, 35)
  }, [month, year])
  const byDate = useMemo(() => summaryMap(summaries), [summaries])
  const monthRef = useRef<HTMLElement>(null)
  const dayRef = useRef<HTMLElement>(null)

  function scrollTo(element: HTMLElement | null) {
    element?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' })
  }

  function pickDay(date: string) {
    onSelectDate(date)
    window.requestAnimationFrame(() => {
      const month = monthRef.current
      const day = dayRef.current
      // On wide screens the day is next to the month and already in view.
      if (month && day && day.getBoundingClientRect().top >= month.getBoundingClientRect().bottom) scrollTo(day)
    })
  }

  useSlideIn(() => monthRef.current?.querySelector('.month-view-grid'), year * 12 + month)
  const photos = useDayCovers(`${year}-${String(month + 1).padStart(2, '0')}`, photoRevision, onUnauthorized)
  const waiting = useWaiting()
  const moods = useMonthMoods(`${year}-${String(month + 1).padStart(2, '0')}`, onUnauthorized)
  return <div className="calendar-view-stack month-calendar-split">
    <section ref={monthRef} className="content-card calendar-main-view" aria-labelledby="month-view-title">
      <h2 className="sr-only" id="month-view-title">{monthLabel(year, month)}</h2>
      {/* The days stand already, so the numbers arrive in their places without moving anything. */}
      {loading && <p className="sr-only" role="status">Đang tải dữ liệu lịch…</p>}
      <RangeFeedback error={error} loading={false} onRetry={onRetry} />
      <div className="month-view-weekdays" aria-hidden="true">{monthWeekDays.map((day) => <span key={day}>{day}</span>)}</div>
      <div className="month-view-grid">{cells.map((cell) => {
        const summary = byDate.get(cell.key)
        // A photo still on its way is shown already, unless the day has one.
        const cover = cell.inMonth ? photos?.covers.get(cell.key)?.thumbnailUrl ?? waiting.find((moment) => moment.date === cell.key)?.url : undefined
        const mood = cell.inMonth ? moods?.get(cell.key) : undefined
        const tasks = cell.inMonth && summary && summary.total > 0 ? summary : undefined
        return <button key={cell.key} data-day={cell.key} type="button" className={`${cell.inMonth ? '' : 'outside'} ${cell.key === selectedDate ? 'selected' : ''} ${cell.key === today ? 'today' : ''} ${cover ? 'has-photo' : ''}`} onClick={() => pickDay(cell.key)} aria-pressed={cell.key === selectedDate} aria-label={`${formatLocalDate(cell.key)}${tasks ? `, xong ${tasks.completed}/${tasks.total} việc` : ''}${cover ? ', có ảnh' : ''}${mood ? `, tâm trạng: ${moodLabel(mood)}` : ''}`}>
          {cover && <PrivateImage className="month-day-photo" path={cover} alt="" onUnauthorized={onUnauthorized} showRetry={false} />}
          <span className="month-day-number">{cell.day}</span>
          {mood && <MoodFace mood={mood} />}
          {tasks && <span className="month-day-meta">{cell.key > today ? <span>{tasks.total} việc</span> : <><span>{tasks.completed}/{tasks.total}</span><span>{tasks.completionPercentage}%</span></>}</span>}
        </button>
      })}</div>
      {moods && <MonthMoods byDate={moods} />}
      {photos?.failed && <p className="field-help" role="status">Chưa tải được ảnh của tháng này.</p>}
    </section>
    <section ref={dayRef} className="content-card calendar-selected-day" aria-labelledby="month-selected-title">
      <div className="section-heading"><div><p className="eyebrow">Ngày đã chọn</p><h2 id="month-selected-title">{formatLocalDate(selectedDate)}</h2></div><div className="selected-day-actions"><button className="secondary-button" type="button" onClick={onOpenDay}>Mở chế độ Ngày</button><button className="text-button back-to-month" type="button" onClick={() => scrollTo(monthRef.current)}>↑ Về lịch</button></div></div>
      <DayPhotos key={selectedDate} date={selectedDate} revision={photoRevision} onChanged={onPhotosChanged} onUnauthorized={onUnauthorized} />
      <TaskCollection date={selectedDate} tasks={taskDay.tasks} loading={taskDay.loading} error={taskDay.error} reload={taskDay.reload} acceptTask={acceptTask} removeTask={removeTask} onSeriesChanged={onSeriesChanged} onUnauthorized={onUnauthorized} registerNavigationGuard={registerNavigationGuard} />
    </section>
  </div>
}

export function WeekView({ error, from, loading, onOpenDay, onRetry, onSeriesChanged, onTaskChanged, onTaskDeleted, onUnauthorized, registerNavigationGuard, tasks, to, today }: {
  error?: string
  from: string
  loading: boolean
  onOpenDay: (date: string) => void
  onRetry: () => void
  onSeriesChanged: () => void
  onTaskChanged: (task: Task) => void
  onTaskDeleted: (id: string) => void
  onUnauthorized: () => void
  registerNavigationGuard: GuardRegistrar
  tasks: Task[]
  to: string
  today: string
}) {
  const [selectedTask, setSelectedTask] = useState<Task>()
  const [seriesNotice, setSeriesNotice] = useState<string>()
  const dates = useMemo(() => dateRange(from, to), [from, to])
  const grouped = useMemo(() => new Map(dates.map((date) => [date, tasks.filter((task) => task.date === date).sort((left, right) => left.startTime.localeCompare(right.startTime) || left.id.localeCompare(right.id))])), [dates, tasks])

  function acceptTask(task: Task) {
    setSelectedTask(task)
    onTaskChanged(task)
  }

  return <section className="content-card calendar-main-view" aria-labelledby="week-view-title">
    <div className="section-heading"><h2 id="week-view-title">Kế hoạch trong tuần</h2></div>
    {seriesNotice && <div className="form-message success collection-notice" role="status">{seriesNotice}</div>}
    <RangeFeedback error={error} loading={loading} onRetry={onRetry} />
    {!loading && (!error || tasks.length > 0) && <div className="week-board">{dates.map((date, index) => <section key={date} className={`week-day-column ${date === today ? 'today' : ''}`}>
      <button className="week-day-heading" type="button" onClick={() => onOpenDay(date)}><span>{weekDays[index]}</span><strong>{formatLocalDate(date, { day: '2-digit', month: '2-digit' })}</strong></button>
      <div className="week-task-stack">{(grouped.get(date) ?? []).map((task) => <button key={task.id} type="button" className={`week-task ${task.completed ? 'completed' : ''}`} onClick={() => setSelectedTask(task)}>
        <span>{task.startTime}–{task.endTime}</span><strong>{task.name}</strong><small>{task.completed ? 'Đã hoàn thành' : 'Chưa làm'}{task.recurrence ? ` · ↻ ${repeatLabel[task.recurrence.frequency]}` : ''}</small>
      </button>)}{(grouped.get(date) ?? []).length === 0 && <span className="week-empty">Không có việc</span>}</div>
    </section>)}</div>}
    {selectedTask && <TaskDialogs key={selectedTask.id} task={selectedTask} onClose={() => setSelectedTask(undefined)} onDeleted={(task) => { setSelectedTask(undefined); setSeriesNotice(task.recurrence ? 'Đã xóa lần thực hiện này.' : 'Đã xóa công việc.'); onTaskDeleted(task.id) }} onNotice={setSeriesNotice} onSeriesChanged={(message) => { setSeriesNotice(message); onSeriesChanged() }} onTaskChanged={acceptTask} onUnauthorized={onUnauthorized} registerNavigationGuard={registerNavigationGuard} />}
  </section>
}

export function DayView({ acceptTask, onSeriesChanged, onUnauthorized, registerNavigationGuard, removeTask, selectedDate, taskDay }: {
  acceptTask: (task: Task) => void
  onUnauthorized: () => void
  onSeriesChanged: () => void
  registerNavigationGuard: GuardRegistrar
  removeTask: (id: string) => void
  selectedDate: string
  taskDay: TaskDayState
}) {
  return <div className="calendar-view-stack">
    <section className="content-card calendar-selected-day" aria-labelledby="day-view-title">
      <div className="section-heading"><div><p className="eyebrow">Chế độ Ngày</p><h2 id="day-view-title">{formatLocalDate(selectedDate)}</h2></div>{taskDay.refreshing && <span className="refresh-note">Đang cập nhật…</span>}</div>
      <TaskCollection date={selectedDate} tasks={taskDay.tasks} loading={taskDay.loading} error={taskDay.error} reload={taskDay.reload} acceptTask={acceptTask} removeTask={removeTask} onSeriesChanged={onSeriesChanged} onUnauthorized={onUnauthorized} registerNavigationGuard={registerNavigationGuard} />
    </section>
    <JournalEditor key={selectedDate} date={selectedDate} onUnauthorized={onUnauthorized} registerNavigationGuard={registerNavigationGuard} />
    <section className="content-card" aria-labelledby="day-summary-title"><div className="section-heading"><h2 id="day-summary-title">Tổng quan ngày</h2></div>{taskDay.loading ? <div className="summary-loading">Đang tải tổng quan…</div> : <SummaryCards summary={taskDay.summary} />}</section>
  </div>
}
