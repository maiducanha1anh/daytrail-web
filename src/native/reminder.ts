import { LocalNotifications } from '@capacitor/local-notifications'
import { replaceAlarms } from './alarm'
import { type AlertSound, requestAlertPermission, soundFields } from './alertSound'
import { isNativeApp } from './platform'

const REMINDER_ID = 1
const CHANNEL = { id: 'daily-journal', name: 'Nhắc viết nhật ký' }
const TIME_KEY = 'daytrail-reminder-time'
/** Earlier versions only offered whole hours. */
const HOUR_KEY = 'daytrail-reminder-hour'
const SOUND_KEY = 'daytrail-reminder-sound'
const TITLE = 'Hôm nay của bạn thế nào?'

/** The chosen time (HH:MM) on this phone, or null when the reminder is off. */
export function reminderTimeOfDay(): string | null {
  const time = localStorage.getItem(TIME_KEY)
  if (time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return time
  const hour = localStorage.getItem(HOUR_KEY)
  return hour && /^([01]?\d|2[0-3])$/.test(hour) ? `${hour.padStart(2, '0')}:00` : null
}

export function reminderSound(): AlertSound {
  const sound = localStorage.getItem(SOUND_KEY)
  return sound === 'soft' || sound === 'alarm' ? sound : 'default'
}

/** Calls back when the user taps a reminder or one of its buttons, including when that started the app. */
export function onReminderOpened(callback: (actionId: string, extra: unknown) => void) {
  if (!isNativeApp) return () => undefined
  const listener = LocalNotifications.addListener('localNotificationActionPerformed', ({ actionId, notification }) => callback(actionId, notification.extra))
  return () => void listener.then((handle) => handle.remove())
}

async function schedule(time: string, sound: AlertSound) {
  const [hour, minute] = time.split(':').map(Number)
  await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] })
  if (await replaceAlarms('journal', sound === 'alarm' ? [{ hour, minute, title: TITLE }] : []) > 0) return
  // The text stays generic because it shows on the lock screen.
  await LocalNotifications.schedule({
    notifications: [{
      ...await soundFields(CHANNEL, sound),
      body: 'Dành một phút lưu lại khoảnh khắc đáng nhớ hôm nay nhé.',
      id: REMINDER_ID,
      schedule: { allowWhileIdle: true, on: { hour, minute, second: 0 } },
      title: TITLE,
    }],
  })
}

/** Schedules or cancels the daily reminder. Returns false when the phone blocks notifications. */
export async function setReminder(time: string | null, sound = reminderSound()) {
  if (!isNativeApp) return true
  if (time === null) {
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] })
    await replaceAlarms('journal', [])
    localStorage.removeItem(TIME_KEY)
  } else {
    if (!await requestAlertPermission(sound)) return false
    await schedule(time, sound)
    localStorage.setItem(TIME_KEY, time)
  }
  localStorage.removeItem(HOUR_KEY)
  localStorage.setItem(SOUND_KEY, sound)
  return true
}

/** Applies the saved choice again, so a reminder set by an older version gets its sound. */
export async function refreshReminder() {
  const time = reminderTimeOfDay()
  if (!isNativeApp || !time || (await LocalNotifications.checkPermissions()).display !== 'granted') return
  await schedule(time, reminderSound())
}
