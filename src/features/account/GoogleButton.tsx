import { useEffect, useRef, useState } from 'react'
import { ApiError, dayTrailApi, type DayTrailUser } from '../../api'
import { onGoogleReturn, openGoogle } from '../../native/google'
import { isNativeApp } from '../../native/platform'
import { googleErrorMessage } from './googleError'

/** Hidden until the server says that Google sign-in is set up. */
export function GoogleButton({ disabled, onAuthenticated, onError }: {
  disabled: boolean
  onAuthenticated: (user: DayTrailUser) => void
  onError: (message: string | undefined) => void
}) {
  const [enabled, setEnabled] = useState(false)
  const [busy, setBusy] = useState(false)
  const callbacksRef = useRef({ onAuthenticated, onError })
  useEffect(() => { callbacksRef.current = { onAuthenticated, onError } })

  useEffect(() => {
    const controller = new AbortController()
    void dayTrailApi.googleEnabled(controller.signal).then(setEnabled).catch(() => undefined)
    return () => controller.abort()
  }, [])

  useEffect(() => {
    let exchanging = false
    return onGoogleReturn(async (result) => {
      if ('error' in result) {
        setBusy(false)
        return callbacksRef.current.onError(googleErrorMessage(result.error))
      }
      exchanging = true
      setBusy(true)
      try {
        const { user } = await dayTrailApi.googleAppLogin(result.code, result.verifier)
        callbacksRef.current.onAuthenticated(user)
      } catch (error: unknown) {
        callbacksRef.current.onError(error instanceof ApiError ? error.message : googleErrorMessage('failed'))
      } finally {
        exchanging = false
        setBusy(false)
      }
    }, () => { if (!exchanging) setBusy(false) })
  }, [])

  async function start() {
    setBusy(true)
    onError(undefined)
    if (!isNativeApp) return window.location.assign(dayTrailApi.googleStartUrl())
    try {
      const { challenge, verifier } = await dayTrailApi.googleAppStart()
      await openGoogle(dayTrailApi.googleStartUrl(challenge), verifier)
    } catch (error: unknown) {
      setBusy(false)
      onError(error instanceof ApiError ? error.message : googleErrorMessage('failed'))
    }
  }

  // Coming back with the browser's Back button may restore this page as it was left.
  useEffect(() => {
    const reset = () => setBusy(false)
    window.addEventListener('pageshow', reset)
    return () => window.removeEventListener('pageshow', reset)
  }, [])

  if (!enabled) return null
  return <div className="google-login">
    <p className="auth-divider"><span>hoặc</span></p>
    <button className="google-button" type="button" onClick={() => void start()} disabled={disabled || busy} aria-busy={busy}>
      <svg aria-hidden="true" viewBox="0 0 48 48" width="20" height="20">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      {busy ? 'Đang mở Google…' : 'Tiếp tục với Google'}
    </button>
  </div>
}
