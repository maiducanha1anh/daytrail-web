import { useEffect, useRef } from 'react'

/** Runs the callback when the page or app becomes visible again, with how long it was hidden. */
export function useResume(callback: (hiddenMs: number) => void) {
  const callbackRef = useRef(callback)
  useEffect(() => {
    callbackRef.current = callback
  }, [callback])
  useEffect(() => {
    let hiddenAt: number | undefined
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now()
      else if (hiddenAt !== undefined) {
        const hiddenMs = Date.now() - hiddenAt
        hiddenAt = undefined
        callbackRef.current(hiddenMs)
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => document.removeEventListener('visibilitychange', handleVisibility)
  }, [])
}
