import { useEffect } from 'react'
import { onTasksChanged } from '../features/tasks/changes'
import { useResume } from '../useResume'
import { isNativeApp } from './platform'
import { refreshReminder } from './reminder'
import { requestTaskReminderPermission, syncTaskReminders, taskReminderMinutes } from './taskReminders'

const quietly = () => undefined

/** Keeps the phone's task alarms in step with the tasks while someone is logged in. */
export function useTaskReminders() {
  useEffect(() => {
    if (!isNativeApp) return
    void syncTaskReminders().catch(quietly)
    void refreshReminder().catch(quietly)
    let timer: number | undefined
    const stop = onTasksChanged((planned) => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        // Permission is asked when a task is planned, which is when a reminder makes sense.
        const ready = planned && taskReminderMinutes() !== null ? requestTaskReminderPermission() : Promise.resolve(true)
        void ready.then(() => syncTaskReminders()).catch(quietly)
      }, 600)
    })
    return () => {
      stop()
      window.clearTimeout(timer)
    }
  }, [])
  useResume(() => { if (isNativeApp) void syncTaskReminders().catch(quietly) })
}
