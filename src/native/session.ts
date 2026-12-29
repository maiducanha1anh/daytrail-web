import { SecureStorage } from '@aparajita/capacitor-secure-storage'
import { isNativeApp } from './platform'

// The browser keeps its HttpOnly cookie. The phone app keeps the session token
// encrypted by the operating system (Android Keystore, iPhone Keychain), never in Web Storage.
const TOKEN_KEY = 'daytrail-session'
let cachedToken: Promise<string | null> | undefined

export function sessionToken(): Promise<string | null> {
  if (!isNativeApp) return Promise.resolve(null)
  cachedToken ??= SecureStorage.getItem(TOKEN_KEY).catch(() => {
    // Unreadable (for example after a device restore): ask the user to log in again.
    cachedToken = undefined
    return null
  })
  return cachedToken
}

export async function saveSessionToken(token: string) {
  cachedToken = Promise.resolve(token)
  await SecureStorage.setItem(TOKEN_KEY, token)
}

export async function clearSessionToken() {
  if (!isNativeApp) return
  cachedToken = Promise.resolve(null)
  await SecureStorage.removeItem(TOKEN_KEY)
}
