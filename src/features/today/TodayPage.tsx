import { useCallback, useEffect, useRef, useState } from 'react'
import type { GuardRegistrar } from '../../navigation'
import { JournalEditor } from '../journals/JournalEditor'
import { Memories } from './Memories'
import { TodayOverview } from './TodayOverview'
import { TaskCollection } from '../tasks/TaskCollection'
import { TaskFormDialog, type TaskFormSaveResult } from '../tasks/TaskFormDialog'
import { formatLocalDate, todayKey } from '../tasks/date'
import { useTaskDay } from '../tasks/useTaskDay'
import { useResume } from '../../useResume'

export function TodayPage({ onOpenCalendar, onOpenDay, onOpenMemory, onUnauthorized, registerNavigationGuard, requestNavigation }: {
  onOpenCalendar: () => void
  onOpenDay: (date: string) => void
  onOpenMemory: (date: string) => void
  onUnauthorized: () => void
  registerNavigationGuard: GuardRegistrar
  requestNavigation: (next: () => void) => void
}) {
  const [date, setDate] = useState(todayKey)
  const taskDay = useTaskDay(date, onUnauthorized)
  const [creating, setCreating] = useState(false)
  const [notice, setNotice] = useState<string>()

  // After midnight, move to the new day through the guards so an unsaved draft is never dropped.
  // Each new day asks once: choosing to keep writing leaves yesterday's page open.
  const askedDate = useRef(date)
  const moveToToday = useCallback((askAgain: boolean) => {
    const today = todayKey()
    if (today === date || (today === askedDate.current && !askAgain)) return
    // Wait for an open form or question to finish first.
    if (document.visibilityState === 'hidden' || document.querySelector('[role="dialog"]')) return
    askedDate.current = today
    requestNavigation(() => setDate(today))
  }, [date, requestNavigation])
  useEffect(() => {
    const timer = window.setInterval(() => moveToToday(false), 30_000)
    return () => window.clearInterval(timer)
  }, [moveToToday])
  useResume(() => {
    if (todayKey() === date) void taskDay.refresh()
    else moveToToday(true)
  })

  function created(result: TaskFormSaveResult) {
    setNotice(result.message)
    if (result.task) taskDay.acceptTask(result.task)
    else taskDay.reload()
  }

  return <div className="today-page page-stack">
    <header className="page-heading today-heading"><div><h1>Hôm nay</h1><p>{formatLocalDate(date)}</p></div><div className="page-heading-actions">{taskDay.refreshing && <span className="refresh-note">Đang cập nhật…</span>}<button className="primary-button compact" type="button" onClick={() => setCreating(true)}>＋ Công việc</button></div></header>
    {notice && <div className="form-message success" role="status">{notice}</div>}

    <TodayOverview acceptTask={taskDay.acceptTask} date={date} failed={Boolean(taskDay.error)} loading={taskDay.loading} onOpenDay={onOpenDay} onUnauthorized={onUnauthorized} tasks={taskDay.tasks} />

    <div className="today-columns"><section className="content-card today-tasks-card" aria-labelledby="today-tasks-title">
      <div className="section-heading"><h2 id="today-tasks-title">Công việc</h2><span className="count-badge">{taskDay.tasks.length} việc</span></div>
      <TaskCollection
        date={date}
        tasks={taskDay.tasks}
        loading={taskDay.loading}
        error={taskDay.error}
        reload={taskDay.reload}
        acceptTask={taskDay.acceptTask}
        removeTask={taskDay.removeTask}
        onPlanInCalendar={onOpenCalendar}
        onUnauthorized={onUnauthorized}
        registerNavigationGuard={registerNavigationGuard}
        showFilters
      />
      <div className="today-progress"><span>{taskDay.summary.completed}/{taskDay.summary.total} hoàn thành</span><div className="progress-track"><span style={{ transform: `translateX(${taskDay.summary.completionPercentage - 100}%)` }} /></div></div>
    </section>

    <JournalEditor key={date} date={date} onUnauthorized={onUnauthorized} registerNavigationGuard={registerNavigationGuard} /></div>

    <Memories key={`memories-${date}`} date={date} onOpen={onOpenMemory} onUnauthorized={onUnauthorized} />

    <section className="content-card today-summary-card" aria-labelledby="summary-title">
      <div className="section-heading"><h2 id="summary-title">Tổng quan ngày</h2></div>
      {taskDay.loading ? <div className="summary-loading">Đang tải tổng quan…</div> : taskDay.summary.total === 0 ? <div className="summary-empty"><strong>Ngày này chưa có công việc.</strong></div> : <div className="summary-grid">
        <div><span>Tổng số</span><strong>{taskDay.summary.total}</strong></div>
        <div><span>Đã hoàn thành</span><strong>{taskDay.summary.completed}</strong></div>
        <div><span>Chưa làm</span><strong>{taskDay.summary.incomplete}</strong></div>
        <div className="progress-summary"><span>Tiến độ</span><strong>{taskDay.summary.completionPercentage}%</strong><div className="progress-track" aria-label={`${taskDay.summary.completionPercentage}% hoàn thành`}><span style={{ transform: `translateX(${taskDay.summary.completionPercentage - 100}%)` }} /></div></div>
      </div>}
    </section>
    {creating && <TaskFormDialog date={date} onClose={() => setCreating(false)} onSaved={created} onUnauthorized={onUnauthorized} />}
  </div>
}
