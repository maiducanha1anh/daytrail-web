import { useState } from 'react'
import { ApiError } from '../../api'
import { burst, celebrate, haptic } from '../../effects'
import { BellIcon } from './AlarmSwitch'
import { taskApi } from './api'
import type { GuardRegistrar } from '../../navigation'
import { TaskDialogs } from './TaskDialogs'
import { TaskFormDialog, type TaskFormSaveResult } from './TaskFormDialog'
import { taskErrorMessage } from './useTaskDay'
import type { Task } from './types'

const repeatLabel = { daily: 'Hằng ngày', weekly: 'Hằng tuần', monthly: 'Hằng tháng' } as const

export function TaskCollection({ acceptTask, allowCreate, date, error, loading, onPlanInCalendar, onSeriesChanged, onUnauthorized, registerNavigationGuard, reload, removeTask, showFilters = false, tasks }: {
  acceptTask: (task: Task) => void
  allowCreate?: boolean
  date: string
  error?: string
  loading: boolean
  onPlanInCalendar?: () => void
  onSeriesChanged?: () => void
  onUnauthorized: () => void
  registerNavigationGuard?: GuardRegistrar
  reload: () => void
  removeTask: (id: string) => void
  showFilters?: boolean
  tasks: Task[]
}) {
  const [selectedTask, setSelectedTask] = useState<Task>()
  const [creating, setCreating] = useState(false)
  const [actionError, setActionError] = useState<string>()
  const [actionNotice, setActionNotice] = useState<string>()
  const [filter, setFilter] = useState<'all' | 'incomplete' | 'completed'>('all')
  const [togglingId, setTogglingId] = useState<string>()

  /** Ticking a task feels good; finishing the last one of the day feels better. */
  function reward(task: Task) {
    const rest = tasks.filter((item) => item.id !== task.id)
    if (rest.length > 0 && rest.every((item) => item.completed)) {
      celebrate()
      setActionNotice('Xong hết việc của ngày rồi, giỏi quá!')
    } else haptic('done')
  }

  async function handleToggle(task: Task, button: HTMLElement) {
    if (togglingId) return
    setTogglingId(task.id)
    setActionError(undefined)
    setActionNotice(undefined)
    try {
      if (!task.completed) burst(button)
      const { task: saved } = await taskApi.setCompletion(task.id, !task.completed)
      acceptTask(saved)
      if (saved.completed) reward(saved)
    } catch (toggleError: unknown) {
      if (toggleError instanceof ApiError && toggleError.status === 401) onUnauthorized()
      else setActionError(taskErrorMessage(toggleError))
    } finally {
      setTogglingId(undefined)
    }
  }

  function acceptAndSelect(task: Task) {
    if (task.completed && tasks.some((item) => item.id === task.id && !item.completed)) reward(task)
    acceptTask(task)
    setSelectedTask((current) => current?.id === task.id ? task : current)
  }

  function handleCreated(result: TaskFormSaveResult) {
    setActionNotice(result.message)
    if (result.task) acceptTask(result.task)
    else {
      reload()
      onSeriesChanged?.()
    }
  }

  function handleDeleted(task: Task) {
    setSelectedTask(undefined)
    setActionNotice(task.recurrence ? 'Đã xóa lần thực hiện này.' : 'Đã xóa công việc.')
    removeTask(task.id)
  }

  function handleSeriesChanged(message: string) {
    setActionNotice(message)
    reload()
    onSeriesChanged?.()
  }

  const visibleTasks = tasks.filter((task) => filter === 'all' || (filter === 'completed' ? task.completed : !task.completed))

  return <>
    {showFilters && <div className="task-filters" role="group" aria-label="Lọc công việc">
      <button className={filter === 'all' ? 'active' : ''} type="button" onClick={() => setFilter('all')} aria-pressed={filter === 'all'}>Tất cả</button>
      <button className={filter === 'incomplete' ? 'active' : ''} type="button" onClick={() => setFilter('incomplete')} aria-pressed={filter === 'incomplete'}>Chưa xong</button>
      <button className={filter === 'completed' ? 'active' : ''} type="button" onClick={() => setFilter('completed')} aria-pressed={filter === 'completed'}>Hoàn thành</button>
    </div>}
    {allowCreate && <div className="collection-toolbar"><button className="primary-button compact" type="button" onClick={() => setCreating(true)}>+ Tạo công việc</button></div>}
    {actionNotice && <div className="form-message success collection-notice" role="status">{actionNotice}</div>}
    {(error || actionError) && <div className="load-error" role="alert"><p>{actionError ?? error}</p><button className="secondary-button" type="button" onClick={() => { setActionError(undefined); reload() }}>Thử lại</button></div>}
    {loading ? <div className="loading-block" aria-live="polite" aria-busy="true"><span className="spinner" aria-hidden="true" /><span>Đang tải công việc…</span></div> : error && tasks.length === 0 ? null : visibleTasks.length === 0 ? <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">✓</span><h3>{tasks.length === 0 ? 'Chưa có công việc trong ngày này' : 'Không có công việc phù hợp bộ lọc'}</h3>
      <p>{tasks.length === 0 ? (allowCreate ? 'Bắt đầu bằng một kế hoạch vừa sức cho ngày đã chọn.' : 'Hãy sang Lịch để lập kế hoạch cho hôm nay.') : 'Hãy chọn bộ lọc khác để xem các công việc còn lại.'}</p>
      {onPlanInCalendar && <button className="secondary-button" type="button" onClick={onPlanInCalendar}>Mở Lịch</button>}
    </div> : <ul className="task-list">
      {visibleTasks.map((task) => ({ task, completed: task.completed !== (togglingId === task.id) })).map(({ completed, task }) => <li key={task.id} className={completed ? 'is-completed' : ''}>
        <button className="task-main" type="button" onClick={() => setSelectedTask(task)}>
          <span className="task-time">{task.startTime}<small>{task.endTime}</small>{task.alarm && !completed && <span className="task-alarm" title="Có báo thức"><BellIcon /><span className="sr-only">Có báo thức</span></span>}</span>
          <span className="task-copy"><strong>{task.name}</strong>{(task.priority === 'high' || task.group || task.recurrence) && <span>{task.priority === 'high' && <em className="priority-badge">Quan trọng</em>}{task.group}{task.recurrence && <em className="repeat-badge">↻ {repeatLabel[task.recurrence.frequency]}</em>}</span>}</span>
        </button>
        <button className="task-toggle" type="button" role="checkbox" aria-checked={completed} aria-label={`Hoàn thành ${task.name}`} disabled={togglingId === task.id} onClick={(event) => void handleToggle(task, event.currentTarget)}><span aria-hidden="true">✓</span></button>
      </li>)}
    </ul>}

    {creating && <TaskFormDialog date={date} onClose={() => setCreating(false)} onSaved={handleCreated} onUnauthorized={onUnauthorized} />}
    {selectedTask && <TaskDialogs key={selectedTask.id} task={selectedTask} onClose={() => setSelectedTask(undefined)} onDeleted={handleDeleted} onNotice={setActionNotice} onSeriesChanged={handleSeriesChanged} onTaskChanged={acceptAndSelect} onUnauthorized={onUnauthorized} registerNavigationGuard={registerNavigationGuard} />}
  </>
}
