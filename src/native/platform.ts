import { Capacitor } from '@capacitor/core'

/** True inside the installed phone app, false in every browser. */
export const isNativeApp = Capacitor.isNativePlatform()

/** Only Android groups notifications in channels; asking for one on an iPhone fails. */
export const hasNotificationChannels = Capacitor.getPlatform() === 'android'
