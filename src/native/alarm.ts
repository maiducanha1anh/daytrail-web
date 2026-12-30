import { Capacitor, registerPlugin } from '@capacitor/core'

export type Alarm = { title: string } & ({ at: number } | { hour: number; minute: number })

/** Implemented in ios/App/App/DayTrailAlarmPlugin.swift with Apple's AlarmKit. */
type AlarmPlugin = {
  replace(options: { alarms: Alarm[]; group: string }): Promise<{ scheduled: number }>
  requestPermission(): Promise<{ granted: boolean }>
}

const isIphone = Capacitor.getPlatform() === 'ios'
const plugin = registerPlugin<AlarmPlugin>('DayTrailAlarm')

/** Real alarms ring through silent mode. False on Android, before iOS 26, or when the user says no. */
export async function requestAlarmPermission() {
  if (!isIphone) return false
  return plugin.requestPermission().then(({ granted }) => granted, () => false)
}

/**
 * Replaces the alarms of one group, soonest first. Returns how many the phone accepted;
 * the caller uses ordinary notifications for the rest.
 */
export async function replaceAlarms(group: 'journal' | 'tasks' | 'test', alarms: Alarm[]) {
  if (!isIphone) return 0
  return plugin.replace({ alarms, group }).then(({ scheduled }) => scheduled, () => 0)
}
