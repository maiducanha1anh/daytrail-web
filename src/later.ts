import { type ComponentType, lazy } from 'react'

// Screens that are not needed for the first picture are read a moment after the app has opened,
// so it opens sooner and they are still there by the time someone goes to them.

const RELOADED_KEY = 'daytrail-reloaded-at'
const waiting: (() => Promise<unknown>)[] = []

/** A part of the app in a file of its own. */
export function later<Props>(load: () => Promise<ComponentType<Props>>) {
  let loading: Promise<ComponentType<Props>> | undefined
  const read = () => loading ??= load().catch((error: unknown) => {
    loading = undefined
    throw error
  })
  waiting.push(read)
  return lazy(async () => {
    try {
      return { default: await read() }
    } catch (error) {
      // A new version went online while this page was open, so its old files are gone. Once is enough to get the new one.
      const last = Number(sessionStorage.getItem(RELOADED_KEY))
      if (!navigator.onLine || Date.now() - last < 60_000) throw error
      sessionStorage.setItem(RELOADED_KEY, String(Date.now()))
      window.location.reload()
      return new Promise<never>(() => undefined)
    }
  })
}

/** Reads the remaining parts one after another, so they never hold up what someone is doing. */
export async function readAhead() {
  for (const read of waiting.splice(0)) await read().catch(() => undefined)
}
