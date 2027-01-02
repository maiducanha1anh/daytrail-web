import { useState } from 'react'
import { haptic } from '../../effects'
import { prepareAlarm } from '../../native/alertSound'
import { isNativeApp } from '../../native/platform'
import { syncTaskReminders } from '../../native/taskReminders'

export function BellIcon() {
  return <svg className="bell-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="7" /><path d="M12 9.5V13l2.4 1.6M4 5.5 6.6 3.4M20 5.5l-2.6-2.1" /></svg>
}

/** Turns on a real alarm for one task, and says plainly what will ring, when and where. */
export function AlarmSwitch({ date, disabled = false, onChange, on, startTime }: {
  date: string
  disabled?: boolean
  on: boolean
  onChange: (on: boolean) => void
  startTime: string
}) {
  const [kind, setKind] = useState<'alarm' | 'blocked' | 'notification'>()
  const passed = on && new Date(`${date}T${startTime}:00`) <= new Date()

  async function toggle() {
    haptic()
    onChange(!on)
    // The phone asks for permission here, where it is clear what it is for.
    if (on || !isNativeApp) return
    const ready = await prepareAlarm().catch(() => undefined)
    setKind(ready)
    // The task was often saved while the phone was still asking, so nothing could be set then.
    if (ready && ready !== 'blocked') void syncTaskReminders().catch(() => undefined)
  }

  return <div className="alarm-switch">
    <button type="button" role="switch" aria-checked={on} disabled={disabled} onClick={() => void toggle()}><BellIcon /><span>Báo thức</span><i aria-hidden="true" /></button>
    {on && <p className={kind === 'blocked' ? 'field-error' : 'field-help'} role="status">{passed ? 'Giờ này đã qua nên báo thức sẽ không kêu.'
      : kind === 'blocked' ? 'Điện thoại đang chặn thông báo của DayTrail nên chưa kêu được. Hãy bật lại trong Cài đặt của điện thoại.'
        : !isNativeApp ? `Điện thoại có cài DayTrail sẽ đổ chuông lúc ${startTime}, sau khi bạn mở app trên đó.`
          : kind === 'alarm' ? `Máy sẽ đổ chuông lúc ${startTime}, kể cả khi đang im lặng.`
            : kind === 'notification' ? `Máy sẽ kêu chuông dài lúc ${startTime}. Nếu để im lặng thì có thể không nghe thấy.`
              : `Máy sẽ đổ chuông lúc ${startTime}.`}</p>}
  </div>
}
