import { isNativeApp } from './platform'

// Smaller changes are system bars moving, not the on-screen keyboard.
const KEYBOARD_MIN_HEIGHT = 150

/** Marks the page for the app-only styles and tracks whether the keyboard covers the bottom bar. */
export function setUpAppShell() {
  if (!isNativeApp) return
  const root = document.documentElement
  root.classList.add('is-app')
  let width = window.innerWidth
  let tallest = window.innerHeight
  const update = () => {
    if (window.innerWidth !== width) {
      width = window.innerWidth
      tallest = 0
    }
    const height = Math.min(window.innerHeight, window.visualViewport?.height ?? window.innerHeight)
    tallest = Math.max(tallest, height)
    root.classList.toggle('keyboard-open', tallest - height > KEYBOARD_MIN_HEIGHT)
  }
  window.addEventListener('resize', update)
  window.visualViewport?.addEventListener('resize', update)
}
