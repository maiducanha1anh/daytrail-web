import { Capacitor, registerPlugin } from '@capacitor/core'
import type { Task } from '../features/tasks/types'

/** Implemented in ios/App/App/DayTrailWidgetPlugin.swift. */
type WidgetPlugin = { update(options: { tasks: string | null }): Promise<void> }

const isIphone = Capacitor.getPlatform() === 'ios'
const plugin = registerPlugin<WidgetPlugin>('DayTrailWidget')

/** Gives the Home Screen widget the coming days' tasks, or nothing after logging out. Only the iPhone app has one. */
export async function showOnWidget(tasks: Task[] | undefined) {
  if (!isIphone) return
  const shown = tasks?.map(({ completed, date, endTime, group, name, startTime }) => ({ completed, date, endTime, group: group ?? '', name, startTime }))
  // The widget is an extra: reminders must be planned even when it cannot be updated.
  await plugin.update({ tasks: shown ? JSON.stringify(shown) : null }).catch(() => undefined)
}
