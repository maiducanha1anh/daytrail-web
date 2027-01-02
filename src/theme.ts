import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { isNativeApp } from './native/platform'

export type ThemeChoice = 'system' | 'light' | 'dark'

const STORAGE_KEY = 'daytrail-theme'
// Open screens that are dark in both themes, such as the camera.
let darkScreens = 0
const systemDark = window.matchMedia('(prefers-color-scheme: dark)')

export function themeChoice(): ThemeChoice {
  const stored = localStorage.getItem(STORAGE_KEY)
  return stored === 'light' || stored === 'dark' ? stored : 'system'
}

function apply() {
  const choice = themeChoice()
  const dark = choice === 'dark' || (choice === 'system' && systemDark.matches)
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#111a16' : '#f7f5ee')
  if (isNativeApp) void SystemBars.setStyle({ style: dark || darkScreens > 0 ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined)
}

export function setThemeChoice(choice: ThemeChoice) {
  localStorage.setItem(STORAGE_KEY, choice)
  apply()
}

/** Keeps the clock and battery readable above a dark screen; call the answer when it closes. */
export function showDarkScreen() {
  darkScreens += 1
  apply()
  return () => {
    darkScreens -= 1
    apply()
  }
}

export function setUpTheme() {
  apply()
  systemDark.addEventListener('change', apply)
  // Another tab changed the choice.
  window.addEventListener('storage', (event) => { if (event.key === STORAGE_KEY) apply() })
}
