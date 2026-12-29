import { useState } from 'react'
import type { GuardRegistrar } from '../../navigation'
import { MoveTaskDialog } from './MoveTaskDialog'
import { TaskDetailDialog } from './TaskDetailDialog'
import { TaskFormDialog } from './TaskFormDialog'
import type { Task } from './types'

/** One opened task: its details, from which it can be edited, moved to another day or deleted. */
export function TaskDialogs({ onClose, onDeleted, onNotice, onSeriesChanged, onTaskChanged, onUnauthorized, registerNavigationGuard, task }: {
  onClose: () => void
  onDeleted: (task: Task) => void
  onNotice: (message: string) => void
  onSeriesChanged?: (message: string) => void
  onTaskChanged: (task: Task) => void
  onUnauthorized: () => void
  registerNavigationGuard?: GuardRegistrar
  task: Task
}) {
  const [mode, setMode] = useState<'detail' | 'edit' | 'move'>('detail')
  const showDetail = () => setMode('detail')

  if (mode === 'edit') return <TaskFormDialog date={task.date} task={task} onClose={showDetail} onSaved={(result) => {
    onNotice(result.message)
    if (result.task) onTaskChanged(result.task)
  }} onUnauthorized={onUnauthorized} />
  if (mode === 'move') return <MoveTaskDialog task={task} onClose={showDetail} onMoved={onTaskChanged} onUnauthorized={onUnauthorized} />
  return <TaskDetailDialog task={task} onClose={onClose} onDeleted={onDeleted} onEdit={() => setMode('edit')} onMove={() => setMode('move')} onSeriesChanged={onSeriesChanged} onTaskChanged={onTaskChanged} onUnauthorized={onUnauthorized} registerNavigationGuard={registerNavigationGuard} />
}
