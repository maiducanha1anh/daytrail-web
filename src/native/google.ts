import { App as NativeApp } from '@capacitor/app'
import { Browser } from '@capacitor/browser'
import { isNativeApp } from './platform'

// Google refuses to show its sign-in inside an app, so the app opens the phone's browser and the
// server sends the answer back to this address. The verifier proves that this phone asked for it.
const CALLBACK_PREFIX = 'com.daytrail.app://google?'
const VERIFIER_KEY = 'daytrail-google-verifier'

export type GoogleReturn = { code: string; verifier: string } | { error: string }

function readReturn(url: string | undefined): GoogleReturn | undefined {
  if (!url?.startsWith(CALLBACK_PREFIX)) return undefined
  // Used once: the phone keeps reporting the address that opened the app.
  const verifier = localStorage.getItem(VERIFIER_KEY)
  if (!verifier) return undefined
  localStorage.removeItem(VERIFIER_KEY)
  const query = new URLSearchParams(url.slice(CALLBACK_PREFIX.length))
  const code = query.get('code')
  return code ? { code, verifier } : { error: query.get('error') ?? 'failed' }
}

/** Opens Google in the phone's browser. */
export async function openGoogle(url: string, verifier: string) {
  // Kept on disk because a phone low on memory may close the app while the browser is in front.
  localStorage.setItem(VERIFIER_KEY, verifier)
  await Browser.open({ url })
}

/** Calls back when Google's answer reaches the app, or when the user closes the browser. */
export function onGoogleReturn(onReturn: (result: GoogleReturn) => void, onClosed: () => void) {
  if (!isNativeApp) return () => undefined
  let disposed = false
  const handle = (url: string | undefined) => {
    if (disposed) return
    const result = readReturn(url)
    if (!result) return
    void Browser.close().catch(() => undefined)
    onReturn(result)
  }
  const listeners = [
    NativeApp.addListener('appUrlOpen', ({ url }) => handle(url)),
    Browser.addListener('browserFinished', () => { if (!disposed) onClosed() }),
  ]
  void NativeApp.getLaunchUrl().then((launch) => handle(launch?.url)).catch(() => undefined)
  return () => {
    disposed = true
    listeners.forEach((listener) => void listener.then((item) => item.remove()))
  }
}
