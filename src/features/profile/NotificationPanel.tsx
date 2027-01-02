import { useEffect, useState } from 'react'
import { type AlertSound, notificationsAllowed, testAlert } from '../../native/alertSound'
import { isNativeApp } from '../../native/platform'
import { reminderSound, reminderTimeOfDay, setReminder } from '../../native/reminder'
import { nextTaskReminder, remindsAtStart, setTaskReminder, TASK_REMINDER_MINUTES, taskReminderMinutes, type TaskSound, taskReminderSound } from '../../native/taskReminders'
import { ChoiceField } from '../../pickers/ChoiceField'
import { TimeField } from '../../pickers/TimeField'

const BLOCKED = 'Điện thoại đang chặn thông báo của DayTrail. Hãy bật lại trong Cài đặt của điện thoại rồi chọn lần nữa.'
const DEFAULT_TIME = '21:00'

function minutesLabel(value: number) {
  if (value === 0) return 'Đúng giờ bắt đầu'
  return value === 60 ? 'Trước 1 giờ' : `Trước ${value} phút`
}

const minuteOptions = [{ label: 'Không nhắc', value: null }, ...TASK_REMINDER_MINUTES.map((value) => ({ label: minutesLabel(value), value }))]
const taskSounds: { label: string; value: TaskSound }[] = [
  { label: 'Mặc định của máy', value: 'default' },
  { label: 'Chuông nhẹ', value: 'soft' },
  { label: 'Báo thức cho việc ưu tiên cao', value: 'priority' },
  { label: 'Báo thức cho mọi việc', value: 'alarm' },
]
const journalSounds: { label: string; value: AlertSound }[] = [
  { label: 'Mặc định của máy', value: 'default' },
  { label: 'Chuông nhẹ', value: 'soft' },
  { label: 'Báo thức', value: 'alarm' },
]

const nextTime = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', hour: '2-digit', minute: '2-digit', month: '2-digit', weekday: 'short' })

/** When and how this phone reminds; the choices stay on the phone. */
export function NotificationPanel() {
  const [minutes, setMinutes] = useState(taskReminderMinutes)
  const [atStart, setAtStart] = useState(remindsAtStart)
  const [next, setNext] = useState(nextTaskReminder)
  const [allowed, setAllowed] = useState(true)
  const [taskSound, setTaskSound] = useState(taskReminderSound)
  const [time, setTime] = useState(reminderTimeOfDay)
  const [sound, setSound] = useState(reminderSound)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ error: boolean; text: string }>()

  useEffect(() => {
    if (isNativeApp) void notificationsAllowed().then(setAllowed, () => undefined)
  }, [])

  async function run(work: () => Promise<string | undefined>, fallback: string) {
    setSaving(true)
    setMessage(undefined)
    try {
      const text = await work()
      if (text) setMessage({ error: text === BLOCKED, text })
    } catch {
      setMessage({ error: true, text: fallback })
    } finally {
      setSaving(false)
    }
  }

  const changeTasks = (nextMinutes: number | null, nextSound: TaskSound, nextAtStart = atStart) => run(async () => {
    try {
      const accepted = await setTaskReminder(nextMinutes, nextSound, nextAtStart)
      setAllowed(accepted || nextMinutes === null)
      if (!accepted) return BLOCKED
    } finally {
      setMinutes(taskReminderMinutes())
      setAtStart(remindsAtStart())
      setNext(nextTaskReminder())
      setTaskSound(taskReminderSound())
    }
  }, 'Đã lưu lựa chọn nhưng chưa cập nhật được lời nhắc. DayTrail sẽ thử lại khi có mạng và bạn mở lại app.')

  const changeJournal = (nextTime: string | null, nextSound: AlertSound) => run(async () => {
    if (!await setReminder(nextTime, nextSound)) return BLOCKED
    setTime(nextTime)
    setSound(nextSound)
  }, 'Chưa thể đặt lời nhắc. Vui lòng thử lại.')

  const test = (chosen: AlertSound) => run(async () => {
    const result = await testAlert(chosen)
    if (result === 'blocked') return BLOCKED
    if (result === 'alarm') return 'Báo thức sẽ kêu sau 5 giây, kể cả khi máy đang im lặng.'
    return chosen === 'alarm'
      ? 'Chuông dài sẽ kêu sau 5 giây. Điện thoại này chưa dùng được báo thức thật nên chuông không kêu khi máy im lặng.'
      : 'Lời nhắc sẽ kêu sau 5 giây. Bạn có thể khóa màn hình để thử.'
  }, 'Chưa thử được lời nhắc. Vui lòng thử lại.')

  return <section className="profile-account reminder-panel" aria-labelledby="notification-title">
    <div className="profile-account-heading"><div><p className="eyebrow">Trên điện thoại này</p><h2 id="notification-title">Cài đặt thông báo</h2></div></div>
    <h3>Nhắc công việc</h3>
    <div className="field"><label htmlFor="task-reminder-minutes">Nhắc trước giờ bắt đầu</label>
      <ChoiceField<number | null> id="task-reminder-minutes" label="Nhắc trước giờ bắt đầu" options={minuteOptions} value={minutes} disabled={saving} onChange={(next) => void changeTasks(next, taskSound)} />
    </div>
    {minutes !== null && minutes > 0 && <div className="field"><label htmlFor="task-reminder-start">Khi đến giờ</label>
      <ChoiceField<'off' | 'on'> id="task-reminder-start" label="Khi đến giờ" options={[{ label: 'Nhắc thêm lần nữa', value: 'on' }, { label: 'Không nhắc thêm', value: 'off' }]} value={atStart ? 'on' : 'off'} disabled={saving} onChange={(choice) => void changeTasks(minutes, taskSound, choice === 'on')} />
    </div>}
    {minutes !== null && <div className="field"><label htmlFor="task-reminder-sound">Tiếng nhắc</label>
      <ChoiceField<TaskSound> id="task-reminder-sound" label="Tiếng nhắc công việc" options={taskSounds} value={taskSound} disabled={saving} onChange={(next) => void changeTasks(minutes, next)} />
      <button className="text-button" type="button" disabled={saving} onClick={() => void test(taskSound === 'priority' ? 'alarm' : taskSound)}>Nghe thử</button>
    </div>}
    {(minutes !== null || next) && (allowed
      ? <p className="next-reminder" role="status">{next ? <>Lời nhắc tới: <strong>{nextTime.format(next.at)}</strong>, {next.name}</> : 'Chưa có việc nào sắp tới cần nhắc.'}</p>
      : <p className="form-message error" role="alert">{BLOCKED}</p>)}
    <p className="field-help">Muốn một việc kêu như báo thức, hãy mở việc đó và bật <strong>Báo thức</strong> ngay cạnh giờ. Việc đó vẫn kêu dù ở trên bạn chọn Không nhắc.</p>
    <p className="field-help">Nhắc các việc chưa xong trong 7 ngày tới. Việc tạo trên web sẽ được nhắc sau khi bạn mở app.</p>
    <h3>Nhắc viết nhật ký</h3>
    <div className="field"><label htmlFor="journal-reminder">Mỗi ngày</label>
      <ChoiceField<'off' | 'on'> id="journal-reminder" label="Nhắc viết nhật ký" options={[{ label: 'Không nhắc', value: 'off' }, { label: 'Nhắc mỗi ngày', value: 'on' }]} value={time ? 'on' : 'off'} disabled={saving} onChange={(next) => void changeJournal(next === 'on' ? DEFAULT_TIME : null, sound)} />
    </div>
    {time && <>
      <div className="field"><label htmlFor="journal-reminder-time">Giờ nhắc</label><TimeField id="journal-reminder-time" label="Giờ nhắc viết nhật ký" value={time} onChange={(next) => void changeJournal(next, sound)} /></div>
      <div className="field"><label htmlFor="journal-reminder-sound">Tiếng nhắc</label>
        <ChoiceField<AlertSound> id="journal-reminder-sound" label="Tiếng nhắc viết nhật ký" options={journalSounds} value={sound} disabled={saving} onChange={(next) => void changeJournal(time, next)} />
        <button className="text-button" type="button" disabled={saving} onClick={() => void test(sound)}>Nghe thử</button>
      </div>
    </>}
    {message && <p className={`form-message ${message.error ? 'error' : 'success'}`} role={message.error ? 'alert' : 'status'}>{message.text}</p>}
  </section>
}
