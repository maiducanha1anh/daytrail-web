import { useState } from 'react'
import { REMINDER_HOURS, reminderHour, setReminder } from '../../native/reminder'
import { ChoiceField } from '../../pickers/ChoiceField'

const options = [
  { label: 'Không nhắc', value: null },
  ...REMINDER_HOURS.map((value) => ({ label: `${String(value).padStart(2, '0')}:00`, value })),
]

export function ReminderPanel() {
  const [hour, setHour] = useState(reminderHour)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  async function change(next: number | null) {
    setSaving(true)
    setError(undefined)
    try {
      if (await setReminder(next)) setHour(next)
      else setError('Điện thoại đang chặn thông báo của DayTrail. Hãy bật lại trong Cài đặt của điện thoại rồi chọn giờ lần nữa.')
    } catch {
      setError('Chưa thể đặt lời nhắc. Vui lòng thử lại.')
    } finally {
      setSaving(false)
    }
  }

  return <section className="profile-account reminder-panel" aria-labelledby="reminder-title">
    <div className="profile-account-heading"><div><p className="eyebrow">Trên điện thoại này</p><h2 id="reminder-title">Nhắc viết nhật ký</h2></div></div>
    <div className="field"><label htmlFor="reminder-hour">Giờ nhắc mỗi ngày</label>
      <ChoiceField<number | null> id="reminder-hour" label="Giờ nhắc mỗi ngày" options={options} value={hour} disabled={saving} onChange={(next) => void change(next)} />
    </div>
    {error && <p className="form-message error" role="alert">{error}</p>}
  </section>
}
