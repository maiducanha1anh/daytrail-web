import { BiometricAuth, BiometryError, BiometryErrorType, BiometryType } from '@aparajita/capacitor-biometric-auth'
import { isNativeApp } from './platform'

const STORAGE_KEY = 'daytrail-app-lock'

export const isLockOn = () => isNativeApp && localStorage.getItem(STORAGE_KEY) === '1'

export function setLock(on: boolean) {
  if (on) localStorage.setItem(STORAGE_KEY, '1')
  else localStorage.removeItem(STORAGE_KEY)
}

/** What this phone unlocks with, or undefined when it has no screen lock at all. */
export async function unlockMethod() {
  const { biometryType, deviceIsSecure, isAvailable } = await BiometricAuth.checkBiometry()
  if (!deviceIsSecure && !isAvailable) return undefined
  if (!isAvailable) return 'mật mã máy'
  if (biometryType === BiometryType.faceId) return 'Face ID'
  if (biometryType === BiometryType.touchId) return 'Touch ID'
  return biometryType === BiometryType.fingerprintAuthentication ? 'vân tay' : 'khuôn mặt'
}

/** 'unavailable' means the phone can no longer ask, for example after its passcode was removed. */
export async function unlock(reason: string): Promise<'cancelled' | 'unavailable' | 'unlocked'> {
  try {
    await BiometricAuth.authenticate({ allowDeviceCredential: true, androidTitle: 'DayTrail', cancelTitle: 'Hủy', iosFallbackTitle: 'Dùng mật mã', reason })
    return 'unlocked'
  } catch (error) {
    const gone = [BiometryErrorType.passcodeNotSet, BiometryErrorType.noDeviceCredential, BiometryErrorType.biometryNotAvailable, BiometryErrorType.biometryNotEnrolled]
    return error instanceof BiometryError && gone.includes(error.code) ? 'unavailable' : 'cancelled'
  }
}
