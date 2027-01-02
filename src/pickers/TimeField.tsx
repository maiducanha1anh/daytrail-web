import { type KeyboardEvent, memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { haptic } from '../effects'
import { PickerDialog } from './PickerDialog'

// The same as the row height of .time-wheel in styles.css.
const ROW = 44
const TURNS = 7
const SETTLE_MS = 130
const two = (value: number) => String(value).padStart(2, '0')

/** One column that rolls round and round, as on an iPhone. Also takes arrow keys, typed digits and a tap on a number. */
const TimeWheel = memo(function TimeWheel({ count, label, onChange, value }: { count: number; label: string; onChange: (value: number) => void; value: number }) {
  const wheelRef = useRef<HTMLDivElement>(null)
  const shownRef = useRef(value)
  const settleRef = useRef<number | undefined>(undefined)
  const typedRef = useRef({ at: 0, text: '' })
  const middle = Math.floor(TURNS / 2) * count

  useLayoutEffect(() => {
    if (wheelRef.current) wheelRef.current.scrollTop = (middle + shownRef.current) * ROW
  }, [middle])
  useEffect(() => () => window.clearTimeout(settleRef.current), [])

  function rolled() {
    const wheel = wheelRef.current
    if (!wheel) return
    const next = Math.round(wheel.scrollTop / ROW) % count
    if (next !== shownRef.current) {
      shownRef.current = next
      haptic()
      onChange(next)
    }
    // Back to the middle turn once at rest, where the same numbers stand, so it never reaches an end.
    window.clearTimeout(settleRef.current)
    settleRef.current = window.setTimeout(() => {
      const row = Math.round(wheel.scrollTop / ROW)
      if (row < count || row >= (TURNS - 1) * count) wheel.scrollTop = (middle + row % count) * ROW
    }, SETTLE_MS)
  }

  function rollTo(row: number) {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    wheelRef.current?.scrollTo({ behavior: smooth ? 'smooth' : 'auto', top: row * ROW })
  }

  function jumpTo(next: number) {
    if (wheelRef.current) wheelRef.current.scrollTop = (middle + next) * ROW
  }

  function press(event: KeyboardEvent<HTMLDivElement>) {
    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 }
    if (steps[event.key]) jumpTo((shownRef.current + steps[event.key] + count) % count)
    else if (/^\d$/.test(event.key)) {
      const { at, text } = typedRef.current
      const both = Number(text + event.key)
      const joined = text.length === 1 && event.timeStamp - at < 1_500 && both < count
      typedRef.current = { at: event.timeStamp, text: joined ? '' : event.key }
      jumpTo(joined ? both : Number(event.key))
    } else return
    event.preventDefault()
  }

  return <div ref={wheelRef} className="time-wheel" role="spinbutton" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={count - 1} aria-valuenow={value} aria-valuetext={`${value} ${label.toLowerCase()}`} onKeyDown={press} onScroll={rolled}>
    {Array.from({ length: TURNS * count }, (_, row) => <span key={row} className={row % count === value ? 'is-chosen' : undefined} aria-hidden="true" onClick={() => rollTo(row)}>{two(row % count)}</span>)}
  </div>
})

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
    <div className="time-heads" aria-hidden="true"><span>Giờ</span><span>Phút</span></div>
    <div className="time-wheels">
      <TimeWheel count={24} label="Giờ" onChange={setHour} value={hour} />
      <b aria-hidden="true">:</b>
      <TimeWheel count={60} label="Phút" onChange={setMinute} value={minute} />
    </div>
    <div className="dialog-actions">
      <button className="secondary-button" type="button" onClick={onClose}>Hủy</button>
      <button className="primary-button compact" type="button" onClick={() => { onChange(`${two(hour)}:${two(minute)}`); onClose() }}>Chọn {two(hour)}:{two(minute)}</button>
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
