import { LocalNotifications } from '@capacitor/local-notifications'
import { hasNotificationChannels, isNativeApp } from './platform'

const REMINDER_ID = 1
const CHANNEL_ID = 'daily-journal'
const STORAGE_KEY = 'daytrail-reminder-hour'

export const REMINDER_HOURS = [7, 12, 18, 20, 21, 22]

/** The chosen hour on this phone, or null when the reminder is off. */
export function reminderHour(): number | null {
  const value = Number(localStorage.getItem(STORAGE_KEY) ?? Number.NaN)
  return REMINDER_HOURS.includes(value) ? value : null
}

/** Calls back when the user taps the reminder, including when that tap started the app. */
export function onReminderOpened(callback: () => void) {
  if (!isNativeApp) return () => undefined
  const listener = LocalNotifications.addListener('localNotificationActionPerformed', callback)
  return () => void listener.then((handle) => handle.remove())
}

/** Schedules or cancels the daily reminder. Returns false when the phone blocks notifications. */
export async function setReminder(hour: number | null) {
  if (!isNativeApp) return true
  if (hour === null) {
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] })
    localStorage.removeItem(STORAGE_KEY)
    return true
  }
  const { display } = await LocalNotifications.requestPermissions()
  if (display !== 'granted') return false
  if (hasNotificationChannels) await LocalNotifications.createChannel({ id: CHANNEL_ID, importance: 4, name: 'Nhắc viết nhật ký' })
  // The fixed id replaces the previous schedule. The text stays generic because it shows on the lock screen.
  await LocalNotifications.schedule({
    notifications: [{
      body: 'Dành một phút lưu lại khoảnh khắc đáng nhớ hôm nay nhé.',
      channelId: CHANNEL_ID,
      id: REMINDER_ID,
      schedule: { allowWhileIdle: true, on: { hour, minute: 0, second: 0 } },
      title: 'Hôm nay của bạn thế nào?',
    }],
  })
  localStorage.setItem(STORAGE_KEY, String(hour))
  return true
}
