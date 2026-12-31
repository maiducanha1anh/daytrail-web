import { useEffect, useRef } from 'react'

const RETRY_MS = 20_000

/** While `failed`, asks again quietly: every little while, and as soon as the network or the app is back. */
export function useAutoRetry(failed: boolean, retry: () => void) {
  const retryRef = useRef(retry)
  useEffect(() => { retryRef.current = retry })
  useEffect(() => {
    if (!failed) return
    const again = () => { if (navigator.onLine && document.visibilityState === 'visible') retryRef.current() }
    const timer = window.setInterval(again, RETRY_MS)
    window.addEventListener('online', again)
    document.addEventListener('visibilitychange', again)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('online', again)
      document.removeEventListener('visibilitychange', again)
    }
  }, [failed])
}
