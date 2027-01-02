import { LocalNotifications } from '@capacitor/local-notifications'
import { addDays, todayKey } from '../features/tasks/date'
import { taskApi } from '../features/tasks/api'
import { announceTasksChangedOutside } from '../features/tasks/changes'
import type { Task } from '../features/tasks/types'
import { replaceAlarms } from './alarm'
import { type AlertSound, requestAlertPermission, soundFields } from './alertSound'
import { isNativeApp } from './platform'
import { showOnWidget } from './widget'

// Private: a phone set to hide sensitive content does not show the task on its lock screen.
const CHANNEL = { id: 'task-start', name: 'Nhắc công việc', visibility: 0 } as const
const STORAGE_KEY = 'daytrail-task-reminder-minutes'
const SOUND_KEY = 'daytrail-task-reminder-sound'
const AT_START_KEY = 'daytrail-task-reminder-at-start'
const NEXT_KEY = 'daytrail-next-task-reminder'
/** Lower ids belong to the daily journal reminder. */
const FIRST_ID = 1_000
/** Reminders the user postponed. They stay when the others are planned again. */
const FIRST_SNOOZED_ID = 100
const SNOOZED_IDS = 800
export const SNOOZE_MINUTES = 10
const ACTIONS = 'task-reminder'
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

/** `priority` rings like an alarm for high-priority tasks only. */
export type TaskSound = AlertSound | 'priority'

export function taskReminderSound(): TaskSound {
  const sound = localStorage.getItem(SOUND_KEY)
  return sound === 'soft' || sound === 'alarm' || sound === 'priority' ? sound : 'default'
}

/** Whether an early reminder is followed by another one when the task starts. */
export const remindsAtStart = () => localStorage.getItem(AT_START_KEY) !== 'off'

export type NextReminder = { at: number; name: string }

/** The first reminder now waiting on this phone, to show that it is really set. */
export function nextTaskReminder(): NextReminder | undefined {
  try {
    const next = JSON.parse(localStorage.getItem(NEXT_KEY) ?? 'null') as NextReminder | null
    return next && next.at > Date.now() ? next : undefined
  } catch {
    return undefined
  }
}

/** When to remind about a task; empty when it is done, started or was already reminded. */
export function reminderTimes(task: Task, minutes: number, atStart: boolean, now: Date): Date[] {
  if (task.completed) return []
  const start = new Date(`${task.date}T${task.startTime}:00`)
  const early = new Date(start.getTime() - minutes * 60_000)
  if (early > now) return atStart && minutes > 0 ? [early, start] : [early]
  // Planned at the last minute: the early reminder never rang, so remind at the start instead.
  return start > now && (atStart || new Date(task.updatedAt) > early) ? [start] : []
}

type Reminder = { at: Date; isStart: boolean; rings: boolean; task: Task }

/** Everything this phone should do about a task. Its own alarm rings at the start, even when other reminders are off. */
function remindersOf(task: Task, minutes: number | null, atStart: boolean, sound: TaskSound, now: Date): Reminder[] {
  const start = new Date(`${task.date}T${task.startTime}:00`)
  const usual = minutes === null ? [] : reminderTimes(task, minutes, atStart, now).map((at) => ({ at, isStart: at.getTime() === start.getTime(), rings: sound === 'alarm' || (sound === 'priority' && task.priority === 'high'), task }))
  if (!task.alarm || task.completed || start <= now) return usual
  return [...usual.filter((item) => !item.isStart), { at: start, isStart: true, rings: true, task }]
}

const isSnoozed = (id: number) => id >= FIRST_SNOOZED_ID && id < FIRST_SNOOZED_ID + SNOOZED_IDS

/** Postponed reminders stay for the given tasks, which are still to be done. */
async function cancelScheduled(unfinished = new Set<string>()) {
  localStorage.removeItem(NEXT_KEY)
  const { notifications } = await LocalNotifications.getPending()
  const ids = notifications.filter(({ extra, id }) => id >= FIRST_ID
    || (isSnoozed(id) && !unfinished.has((extra as TaskExtra | undefined)?.taskId ?? ''))).map(({ id }) => ({ id }))
  if (ids.length > 0) await LocalNotifications.cancel({ notifications: ids })
  await replaceAlarms('tasks', [])
}

type TaskExtra = { alarm?: boolean; name: string; startTime: string; taskId: string }

const body = (startTime: string, atStart: boolean) => atStart ? `Đến giờ rồi, bắt đầu lúc ${startTime}` : `Bắt đầu lúc ${startTime}`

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
    const today = todayKey()
    const tasks = await taskApi.listAllForRange(today, addDays(today, DAYS_AHEAD))
    if (!isCurrent()) return
    await showOnWidget(tasks)
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return
    const atStart = remindsAtStart()
    const choice = taskReminderSound()
    const now = new Date()
    const upcoming = tasks
      .flatMap((task) => remindersOf(task, minutes, atStart, choice, now))
      .sort((left, right) => left.at.getTime() - right.at.getTime())
      .slice(0, MAX_SCHEDULED)
    await cancelScheduled(new Set(tasks.filter((task) => !task.completed).map((task) => task.id)))
    if (upcoming.length === 0) return
    await LocalNotifications.registerActionTypes({ types: [{ id: ACTIONS, actions: [
      // Both open the app: a phone may not let a closed app finish its work in the background.
      { foreground: true, id: 'done', title: 'Xong việc này' },
      { foreground: true, id: 'snooze', title: `Nhắc lại sau ${SNOOZE_MINUTES} phút` },
    ] }] })
    const ringing = upcoming.filter(({ rings }) => rings)
    const accepted = await replaceAlarms('tasks', ringing.map(({ at, task }) => ({ at: at.getTime(), title: `${task.startTime} ${task.name}` })))
    const alarms = new Set(ringing.slice(0, accepted))
    const rest = upcoming.filter((item) => !alarms.has(item))
    const [next] = upcoming
    localStorage.setItem(NEXT_KEY, JSON.stringify({ at: next.at.getTime(), name: next.task.name } satisfies NextReminder))
    if (rest.length === 0) return
    // Android lists every sound that was ever prepared in its settings, so only the needed ones are.
    const isLoud = (item: typeof rest[number]) => ringing.includes(item)
    const loud = rest.some(isLoud) ? await soundFields(CHANNEL, 'alarm') : undefined
    const usual = rest.every(isLoud) ? undefined : await soundFields(CHANNEL, choice === 'soft' ? 'soft' : 'default')
    await LocalNotifications.schedule({
      notifications: rest.map((item, index) => ({ ...item, fields: isLoud(item) ? loud : usual, index })).map(({ at, fields, index, isStart, task }) => ({
        ...fields,
        actionTypeId: ACTIONS,
        body: body(task.startTime, isStart),
        extra: { alarm: task.alarm, name: task.name, startTime: task.startTime, taskId: task.id } satisfies TaskExtra,
        id: FIRST_ID + index,
        schedule: { allowWhileIdle: true, at },
        title: task.name,
      })),
    })
  })
}

/** Saves the choice for this phone. Returns false when the phone blocks notifications. */
export async function setTaskReminder(minutes: number | null, sound: TaskSound, atStart = remindsAtStart()) {
  if (minutes !== null && !await requestAlertPermission(sound === 'priority' ? 'alarm' : sound)) return false
  localStorage.setItem(SOUND_KEY, sound)
  localStorage.setItem(AT_START_KEY, atStart ? 'on' : 'off')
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
  return enqueue(async () => {
    await showOnWidget(undefined)
    await cancelScheduled()
  })
}

/** Reminds about the same task again in a few minutes. */
async function snooze(task: TaskExtra) {
  const choice = taskReminderSound()
  await LocalNotifications.schedule({
    notifications: [{
      ...await soundFields(CHANNEL, choice === 'alarm' || task.alarm ? 'alarm' : choice === 'soft' ? 'soft' : 'default'),
      actionTypeId: ACTIONS,
      body: `Nhắc lại, giờ bắt đầu là ${task.startTime}`,
      extra: task,
      id: FIRST_SNOOZED_ID + Math.floor(Date.now() / 1_000) % SNOOZED_IDS,
      schedule: { allowWhileIdle: true, at: new Date(Date.now() + SNOOZE_MINUTES * 60_000) },
      title: task.name,
    }],
  })
}

/** Does what a button on a task reminder says, and returns what to tell the user. Undefined for a plain tap. */
export async function answerTaskReminder(actionId: string, extra: unknown) {
  const task = extra as TaskExtra | undefined
  if (!task?.taskId) return undefined
  if (actionId === 'done') {
    await taskApi.setCompletion(task.taskId, true)
    announceTasksChangedOutside()
    return `Đã xong: ${task.name}`
  }
  if (actionId !== 'snooze') return undefined
  await snooze(task)
  return `Sẽ nhắc lại sau ${SNOOZE_MINUTES} phút.`
}
