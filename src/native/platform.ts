import { Capacitor } from '@capacitor/core'

/** True inside the installed phone app, false in every browser. */
export const isNativeApp = Capacitor.isNativePlatform()
