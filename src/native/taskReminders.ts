import { LocalNotifications } from '@capacitor/local-notifications'
import { addDays, todayKey } from '../features/tasks/date'
import { taskApi } from '../features/tasks/api'
import type { Task } from '../features/tasks/types'
import { hasNotificationChannels, isNativeApp } from './platform'

const CHANNEL_ID = 'task-start'
const STORAGE_KEY = 'daytrail-task-reminder-minutes'
/** Lower ids belong to the daily journal reminder. */
const FIRST_ID = 1_000
/** The phone keeps these alarms without the app, so opening DayTrail once a week is enough. */
const DAYS_AHEAD = 7
const MAX_SCHEDULED = 60

export const TASK_REMINDER_MINUTES = [0, 5, 10, 15, 30, 60]
const DEFAULT_MINUTES = 10

/** Minutes before a task starts, or null when task reminders are off on this phone. */
export function taskReminderMinutes(): number | null {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored === 'off') return null
  const value = Number(stored ?? Number.NaN)
  return TASK_REMINDER_MINUTES.includes(value) ? value : DEFAULT_MINUTES
}

/** When to remind about a task, or undefined when it is done, started or was already reminded. */
export function reminderTime(task: Task, minutes: number, now: Date) {
  if (task.completed) return undefined
  const start = new Date(`${task.date}T${task.startTime}:00`)
  const early = new Date(start.getTime() - minutes * 60_000)
  if (early > now) return early
  // Planned at the last minute: the early reminder never rang, so remind at the start instead.
  if (start > now && new Date(task.updatedAt) > early) return start
  return undefined
}

async function cancelScheduled() {
  const { notifications } = await LocalNotifications.getPending()
  const ids = notifications.filter(({ id }) => id >= FIRST_ID).map(({ id }) => ({ id }))
  if (ids.length > 0) await LocalNotifications.cancel({ notifications: ids })
}

let latest = 0
let queue: Promise<unknown> = Promise.resolve()

/** Runs one change at a time; a newer request makes the older ones stop. */
function enqueue<T>(work: (isCurrent: () => boolean) => Promise<T>): Promise<T> {
  const mine = ++latest
  const result = queue.then(() => work(() => mine === latest))
  queue = result.catch(() => undefined)
  return result
}

/** Replaces this phone's task alarms with the coming days' unfinished tasks. */
export function syncTaskReminders() {
  if (!isNativeApp) return Promise.resolve()
  return enqueue(async (isCurrent) => {
    const minutes = taskReminderMinutes()
    if (minutes === null) return cancelScheduled()
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return
    const today = todayKey()
    const tasks = await taskApi.listAllForRange(today, addDays(today, DAYS_AHEAD))
    if (!isCurrent()) return
    const now = new Date()
    const upcoming = tasks
      .flatMap((task) => {
        const at = reminderTime(task, minutes, now)
        return at ? [{ at, task }] : []
      })
      .sort((left, right) => left.at.getTime() - right.at.getTime())
      .slice(0, MAX_SCHEDULED)
    await cancelScheduled()
    if (upcoming.length === 0) return
    // Private: a phone set to hide sensitive content does not show the task on its lock screen.
    if (hasNotificationChannels) await LocalNotifications.createChannel({ id: CHANNEL_ID, importance: 4, name: 'Nhắc công việc', visibility: 0 })
    await LocalNotifications.schedule({
      notifications: upcoming.map(({ at, task }, index) => ({
        body: `Bắt đầu lúc ${task.startTime}`,
        channelId: CHANNEL_ID,
        id: FIRST_ID + index,
        schedule: { allowWhileIdle: true, at },
        title: task.name,
      })),
    })
  })
}

/** Saves the choice for this phone. Returns false when the phone blocks notifications. */
export async function setTaskReminderMinutes(minutes: number | null) {
  if (minutes !== null && !await requestTaskReminderPermission()) return false
  localStorage.setItem(STORAGE_KEY, minutes === null ? 'off' : String(minutes))
  await syncTaskReminders()
  return true
}

/** Asks for permission to notify, unless reminders are off. The phone asks the user at most a few times. */
export async function requestTaskReminderPermission() {
  if (!isNativeApp) return false
  const current = await LocalNotifications.checkPermissions()
  if (current.display === 'granted') return true
  return (await LocalNotifications.requestPermissions()).display === 'granted'
}

/** After logging out, nothing about the account's tasks may ring on this phone. */
export function clearTaskReminders() {
  if (!isNativeApp) return Promise.resolve()
  return enqueue(cancelScheduled)
}
