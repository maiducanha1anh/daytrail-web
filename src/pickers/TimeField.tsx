import { useState } from 'react'
import { PickerDialog } from './PickerDialog'

const HOURS = Array.from({ length: 24 }, (_, index) => index)
const MINUTES = Array.from({ length: 12 }, (_, index) => index * 5)
const two = (value: number) => String(value).padStart(2, '0')

function TimePicker({ label, onChange, onClose, value }: {
  label: string
  onChange: (value: string) => void
  onClose: () => void
  value: string
}) {
  const [hour, setHour] = useState(() => Number(value.slice(0, 2)) || 0)
  const [minute, setMinute] = useState(() => Number(value.slice(3, 5)) || 0)
  return <PickerDialog label={label} onClose={onClose}>
    <p className="eyebrow">{label}</p>
    <div className="picker-time" aria-live="polite">
      <button className="icon-button" type="button" onClick={() => setMinute((minute + 59) % 60)} aria-label="Bớt 1 phút">−</button>
      <strong>{two(hour)}:{two(minute)}</strong>
      <button className="icon-button" type="button" onClick={() => setMinute((minute + 1) % 60)} aria-label="Thêm 1 phút">+</button>
    </div>
    <h3 className="picker-group">Giờ</h3>
    <div className="picker-numbers">{HOURS.map((item) => <button key={item} type="button" className={item === hour ? 'selected' : ''} data-current={item === hour || undefined} aria-pressed={item === hour} aria-label={`${item} giờ`} onClick={() => setHour(item)}>{two(item)}</button>)}</div>
    <h3 className="picker-group">Phút</h3>
    <div className="picker-numbers">{MINUTES.map((item) => <button key={item} type="button" className={item === minute ? 'selected' : ''} aria-pressed={item === minute} aria-label={`${item} phút`} onClick={() => setMinute(item)}>{two(item)}</button>)}</div>
    <div className="dialog-actions">
      <button className="secondary-button" type="button" onClick={onClose}>Hủy</button>
      <button className="primary-button compact" type="button" onClick={() => { onChange(`${two(hour)}:${two(minute)}`); onClose() }}>Chọn giờ</button>
    </div>
  </PickerDialog>
}

export function TimeField({ id, invalid, label, onChange, value }: {
  id: string
  invalid?: boolean
  label: string
  onChange: (value: string) => void
  value: string
}) {
  const [open, setOpen] = useState(false)
  return <>
    <button id={id} className={`picker-field${invalid ? ' is-invalid' : ''}`} type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      <span>{value}</span><span className="picker-arrow" aria-hidden="true">▾</span>
    </button>
    {open && <TimePicker label={label} onChange={onChange} onClose={() => setOpen(false)} value={value} />}
  </>
}
