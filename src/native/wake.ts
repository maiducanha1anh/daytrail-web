import { isNativeApp } from './platform'

// The free server sleeps after 15 quiet minutes and needs about a minute to start. While it
// sleeps, requests fail in ways that look like a lost connection, so ask it to start first.
// (On the web the page itself comes from that server, so opening the page already wakes it.)
const FRESH_MS = 10 * 60_000
const GIVE_UP_MS = 100_000
const RETRY_MS = 3_000
const SHOW_NOTICE_MS = 2_500

let lastAnswer = 0
let waking: Promise<void> | undefined
const listeners = new Set<(visible: boolean) => void>()

/** Tells the interface when the wait is long enough to explain. */
export function onServerWaking(listener: (visible: boolean) => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}

export function serverAnswered() {
  lastAnswer = Date.now()
}

async function isAwake(apiBase: string) {
  try {
    // No extra headers: this stays a simple request, without a preflight the sleeping server refuses.
    const response = await fetch(`${apiBase}/api/health`, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(30_000) })
    return response.ok && (await response.json() as { status?: string }).status === 'ok'
  } catch {
    return false
  }
}

async function wake(apiBase: string) {
  const started = Date.now()
  const notice = setTimeout(() => listeners.forEach((listener) => listener(true)), SHOW_NOTICE_MS)
  try {
    while (!await isAwake(apiBase)) {
      if (!navigator.onLine || Date.now() - started > GIVE_UP_MS) return
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS))
    }
    serverAnswered()
  } finally {
    clearTimeout(notice)
    listeners.forEach((listener) => listener(false))
  }
}

/** Resolves once the server is up, or after giving up; the real request then reports the problem. */
export function serverAwake(apiBase: string): Promise<void> {
  if (!isNativeApp || !apiBase.startsWith('https://') || Date.now() - lastAnswer < FRESH_MS) return Promise.resolve()
  waking ??= wake(apiBase).finally(() => { waking = undefined })
  return waking
}
