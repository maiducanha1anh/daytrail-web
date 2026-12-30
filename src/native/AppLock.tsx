import { useCallback, useEffect, useRef, useState } from 'react'
import { Logo } from '../Logo'
import { isLockOn, setLock, unlock } from './lock'

/** Short trips to another app, such as choosing a photo, do not lock. */
const LOCK_AFTER_MS = 60_000

/** Covers the app until its owner unlocks it. What is underneath stays as it was, drafts included. */
export function AppLock({ onSignInAgain }: { onSignInAgain: () => void }) {
  const [locked, setLocked] = useState(isLockOn)
  const [unavailable, setUnavailable] = useState(false)
  const askingRef = useRef(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const ask = useCallback(async () => {
    if (askingRef.current) return
    askingRef.current = true
    const result = await unlock('Mở khóa DayTrail')
    askingRef.current = false
    if (result === 'unlocked') setLocked(false)
    setUnavailable(result === 'unavailable')
  }, [])

  useEffect(() => {
    let hiddenAt: number | undefined
    const change = () => {
      const hidden = document.visibilityState === 'hidden'
      // Also hides the text in the phone's list of open apps.
      document.documentElement.classList.toggle('app-covered', hidden && isLockOn())
      if (hidden) hiddenAt = Date.now()
      else if (hiddenAt !== undefined && !askingRef.current && isLockOn() && Date.now() - hiddenAt > LOCK_AFTER_MS) setLocked(true)
    }
    document.addEventListener('visibilitychange', change)
    return () => {
      document.removeEventListener('visibilitychange', change)
      document.documentElement.classList.remove('app-covered')
    }
  }, [])

  useEffect(() => {
    if (!locked) return
    panelRef.current?.focus()
    const timer = window.setTimeout(() => void ask(), 0)
    return () => window.clearTimeout(timer)
  }, [ask, locked])

  if (!locked) return null
  return <div ref={panelRef} className="app-lock" role="alertdialog" aria-modal="true" aria-labelledby="app-lock-title" tabIndex={-1}>
    <Logo />
    <h1 id="app-lock-title">DayTrail đang khóa</h1>
    {unavailable && <p>Điện thoại không còn khóa màn hình để xác nhận. Hãy đăng nhập lại để tiếp tục.</p>}
    <button className="primary-button" type="button" onClick={() => void ask()}>Mở khóa</button>
    <button className="text-button" type="button" onClick={() => { setLock(false); setLocked(false); onSignInAgain() }}>Đăng nhập lại bằng mật khẩu</button>
  </div>
}
