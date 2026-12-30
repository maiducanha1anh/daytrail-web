import { useEffect, useState } from 'react'
import { isLockOn, setLock, unlock, unlockMethod } from '../../native/lock'

export function LockPanel() {
  const [on, setOn] = useState(isLockOn)
  const [method, setMethod] = useState<string | null>()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let current = true
    unlockMethod().then((value) => { if (current) setMethod(value ?? null) }).catch(() => { if (current) setMethod(null) })
    return () => { current = false }
  }, [])

  async function toggle() {
    setBusy(true)
    // Both ways ask first, so nobody else can turn it off.
    if (await unlock(on ? 'Tắt khóa DayTrail' : 'Bật khóa DayTrail') === 'unlocked') {
      setLock(!on)
      setOn(!on)
    }
    setBusy(false)
  }

  return <section className="profile-account" aria-labelledby="lock-title">
    <div className="profile-account-heading"><div><h2 id="lock-title">Khóa ứng dụng</h2><p>{method === null
      ? 'Hãy đặt khóa màn hình cho điện thoại trước.'
      : `Hỏi ${method ?? 'khóa màn hình'} khi mở DayTrail hoặc quay lại sau một phút.`}</p></div>
      <button className="secondary-button" type="button" aria-pressed={on} disabled={busy || (!method && !on)} onClick={() => void toggle()}>{on ? 'Tắt khóa' : 'Bật khóa'}</button>
    </div>
  </section>
}
