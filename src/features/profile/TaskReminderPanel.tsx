import { useState } from 'react'
import { setTaskReminderMinutes, TASK_REMINDER_MINUTES, taskReminderMinutes } from '../../native/taskReminders'
import { ChoiceField } from '../../pickers/ChoiceField'

function minutesLabel(value: number) {
  if (value === 0) return 'Đúng giờ bắt đầu'
  return value === 60 ? 'Trước 1 giờ' : `Trước ${value} phút`
}

const options = [
  { label: 'Không nhắc', value: null },
  ...TASK_REMINDER_MINUTES.map((value) => ({ label: minutesLabel(value), value })),
]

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
    <div className="field"><label htmlFor="task-reminder-minutes">Nhắc trước giờ bắt đầu</label>
      <ChoiceField<number | null> id="task-reminder-minutes" label="Nhắc trước giờ bắt đầu" options={options} value={minutes} disabled={saving} onChange={(next) => void change(next)} />
    </div>
    <p className="field-help">Nhắc các việc chưa xong trong 7 ngày tới. Việc tạo trên web sẽ được nhắc sau khi bạn mở app.</p>
    {error && <p className="form-message error" role="alert">{error}</p>}
  </section>
}
