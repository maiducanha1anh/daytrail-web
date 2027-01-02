import { LocalNotifications } from '@capacitor/local-notifications'
import { replaceAlarms, requestAlarmPermission } from './alarm'
import { hasNotificationChannels, isNativeApp } from './platform'

export type AlertSound = 'default' | 'soft' | 'alarm'

// In public/ for the iPhone and in res/raw for Android. An iPhone plays its own sound for an unknown name.
const FILES: Record<AlertSound, string | undefined> = { alarm: 'chuong_bao_thuc.wav', default: undefined, soft: 'chuong_nhe.wav' }
const NAMES: Record<AlertSound, string> = { alarm: ' (báo thức)', default: '', soft: ' (chuông nhẹ)' }
const TEST_ID = 2
const TEST_DELAY_MS = 5_000

type Channel = { id: string; name: string; visibility?: 0 }

/** The fields that give a notification its sound. Android fixes the sound per channel, so each sound has its own. */
export async function soundFields(channel: Channel, sound: AlertSound) {
  const file = FILES[sound]
  const channelId = sound === 'default' ? channel.id : `${channel.id}-${sound}`
  if (hasNotificationChannels) {
    await LocalNotifications.createChannel({ ...channel, id: channelId, importance: 4, name: `${channel.name}${NAMES[sound]}`, ...(file ? { sound: file, vibration: true } : {}) })
  }
  return { channelId, sound: file ?? 'default' }
}

/** Whether the phone lets DayTrail notify, without asking. Not decided yet counts as allowed. */
export async function notificationsAllowed() {
  return (await LocalNotifications.checkPermissions()).display !== 'denied'
}

/** Asks for everything a sound needs. Returns false when the phone blocks notifications. */
export async function requestAlertPermission(sound: AlertSound) {
  if (!isNativeApp) return false
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') return false
  if (sound === 'alarm') await requestAlarmPermission()
  return true
}

/** Asks for what an alarm needs. Says whether it can be a real one, which also rings in silent mode. */
export async function prepareAlarm(): Promise<'alarm' | 'blocked' | 'notification'> {
  if ((await LocalNotifications.requestPermissions()).display !== 'granted') return 'blocked'
  return await requestAlarmPermission() ? 'alarm' : 'notification'
}

/** Rings once in a few seconds, exactly like a real reminder. Says whether it will be a real alarm. */
export async function testAlert(sound: AlertSound): Promise<'alarm' | 'blocked' | 'notification'> {
  if (!await requestAlertPermission(sound)) return 'blocked'
  const at = Date.now() + TEST_DELAY_MS
  const title = 'DayTrail nhắc thử'
  if (await replaceAlarms('test', sound === 'alarm' ? [{ at, title }] : []) > 0) return 'alarm'
  const fields = await soundFields({ id: 'test', name: 'Nhắc thử' }, sound)
  await LocalNotifications.schedule({ notifications: [{ ...fields, body: 'Lời nhắc của bạn sẽ kêu như thế này.', id: TEST_ID, schedule: { allowWhileIdle: true, at: new Date(at) }, title }] })
  return 'notification'
}
