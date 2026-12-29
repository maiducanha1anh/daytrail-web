import { useState } from 'react'
import { setTaskReminderMinutes, TASK_REMINDER_MINUTES, taskReminderMinutes } from '../../native/taskReminders'

export function TaskReminderPanel() {
  const [minutes, setMinutes] = useState(taskReminderMinutes)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string>()

  async function change(next: number | null) {
    setSaving(true)
    setError(undefined)
    try {
      if (await setTaskReminderMinutes(next)) setMinutes(next)
      else setError('Điện thoại đang chặn thông báo của DayTrail. Hãy bật lại trong Cài đặt của điện thoại rồi chọn lần nữa.')
    } catch {
      setMinutes(taskReminderMinutes())
      setError('Đã lưu lựa chọn nhưng chưa cập nhật được lời nhắc. DayTrail sẽ thử lại khi có mạng và bạn mở lại app.')
    } finally {
      setSaving(false)
    }
  }

  return <section className="profile-account reminder-panel" aria-labelledby="task-reminder-title">
    <div className="profile-account-heading"><div><p className="eyebrow">Trên điện thoại này</p><h2 id="task-reminder-title">Nhắc công việc</h2></div></div>
    <label className="field"><span>Nhắc trước giờ bắt đầu</span>
      <select value={minutes ?? ''} disabled={saving} onChange={(event) => void change(event.target.value === '' ? null : Number(event.target.value))}>
        <option value="">Không nhắc</option>
        {TASK_REMINDER_MINUTES.map((value) => <option key={value} value={value}>{value === 0 ? 'Đúng giờ bắt đầu' : value === 60 ? 'Trước 1 giờ' : `Trước ${value} phút`}</option>)}
      </select>
    </label>
    <p className="field-help">Nhắc các việc chưa xong trong 7 ngày tới. Việc tạo trên web sẽ được nhắc sau khi bạn mở app.</p>
    {error && <p className="form-message error" role="alert">{error}</p>}
  </section>
}
