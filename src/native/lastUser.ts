import type { DayTrailUser } from '../api'
import { isNativeApp } from './platform'

// Lets the phone app open straight away, also without a connection. The server still checks every request.
const STORAGE_KEY = 'daytrail-last-user'

export function lastUser(): DayTrailUser | undefined {
  if (!isNativeApp) return undefined
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as DayTrailUser | null ?? undefined
  } catch {
    return undefined
  }
}

export function rememberUser(user: DayTrailUser | undefined) {
  if (!isNativeApp) return
  if (user) localStorage.setItem(STORAGE_KEY, JSON.stringify(user))
  else localStorage.removeItem(STORAGE_KEY)
}
