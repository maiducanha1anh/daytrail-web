import { useState } from 'react'
import { formatLocalDate, monthCells, parseLocalDate, todayKey } from '../features/tasks/date'
import { PickerDialog } from './PickerDialog'

const weekDays = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

function DatePicker({ label, max, min, onChange, onClose, value }: {
  label: string
  max?: string
  min?: string
  onChange: (value: string) => void
  onClose: () => void
  value: string
}) {
  const today = todayKey()
  const shown = parseLocalDate(value) ?? parseLocalDate(min && min > today ? min : today) ?? new Date()
  const [year, setYear] = useState(shown.getFullYear())
  const [month, setMonth] = useState(shown.getMonth())
  const [choosingMonth, setChoosingMonth] = useState(false)
  const allowed = (key: string) => (!min || key >= min) && (!max || key <= max)

  function step(offset: number) {
    if (choosingMonth) {
      setYear(year + offset)
      return
    }
    const next = new Date(year, month + offset, 1)
    setYear(next.getFullYear())
    setMonth(next.getMonth())
  }

  function choose(key: string) {
    onChange(key)
    onClose()
  }

  function monthAllowed(index: number) {
    const key = `${year}-${String(index + 1).padStart(2, '0')}`
    return (!min || key >= min.slice(0, 7)) && (!max || key <= max.slice(0, 7))
  }

  const all = monthCells(year, month)
  const cells = all.slice(35).some((cell) => cell.inMonth) ? all : all.slice(0, 35)
  return <PickerDialog label={label} onClose={onClose}>
    <p className="eyebrow">{label}</p>
    <p className="picker-value">{value ? formatLocalDate(value) : 'Chưa chọn ngày'}</p>
    <div className="picker-toolbar">
      <button className="icon-button" type="button" onClick={() => step(-1)} aria-label={choosingMonth ? 'Năm trước' : 'Tháng trước'}>‹</button>
      <button className="picker-title" type="button" onClick={() => setChoosingMonth(!choosingMonth)} aria-expanded={choosingMonth}>{choosingMonth ? `Năm ${year}` : `Tháng ${month + 1}, ${year}`}<span aria-hidden="true">{choosingMonth ? '▴' : '▾'}</span></button>
      <button className="icon-button" type="button" onClick={() => step(1)} aria-label={choosingMonth ? 'Năm sau' : 'Tháng sau'}>›</button>
    </div>
    {choosingMonth
      ? <div className="picker-months">{Array.from({ length: 12 }, (_, index) => <button key={index} type="button" className={index === month ? 'selected' : ''} disabled={!monthAllowed(index)} onClick={() => { setMonth(index); setChoosingMonth(false) }}>Tháng {index + 1}</button>)}</div>
      : <>
        <div className="picker-week" aria-hidden="true">{weekDays.map((day) => <span key={day}>{day}</span>)}</div>
        <div className="picker-days">{cells.map((cell) => <button
          key={cell.key}
          type="button"
          className={`${cell.inMonth ? '' : 'outside'}${cell.key === value ? ' selected' : ''}${cell.key === today ? ' today' : ''}`}
          data-current={cell.key === value || undefined}
          disabled={!allowed(cell.key)}
          onClick={() => choose(cell.key)}
          aria-label={formatLocalDate(cell.key)}
          aria-pressed={cell.key === value}
        >{cell.day}</button>)}</div>
      </>}
    <div className="dialog-actions">
      <button className="secondary-button" type="button" onClick={onClose}>Đóng</button>
      {allowed(today) && <button className="secondary-button" type="button" onClick={() => choose(today)}>Hôm nay</button>}
    </div>
  </PickerDialog>
}

/** Replaces the phone's own date popup, which is in English and in another style. */
export function DateField({ disabled, id, invalid, label, max, min, onChange, value }: {
  disabled?: boolean
  id: string
  invalid?: boolean
  label: string
  max?: string
  min?: string
  onChange: (value: string) => void
  value: string
}) {
  const [open, setOpen] = useState(false)
  return <>
    <button id={id} className={`picker-field${value ? '' : ' is-empty'}${invalid ? ' is-invalid' : ''}`} type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      <span>{value ? formatLocalDate(value, { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' }) : 'Chọn ngày'}</span><span className="picker-arrow" aria-hidden="true">▾</span>
    </button>
    {open && <DatePicker label={label} max={max} min={min} onChange={onChange} onClose={() => setOpen(false)} value={value} />}
  </>
}
