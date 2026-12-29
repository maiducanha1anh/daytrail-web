import { useState } from 'react'
import { PickerDialog } from './PickerDialog'

/** Replaces a select, whose list the phone draws in its own style. */
export function ChoiceField<T extends string | number | null>({ disabled, id, label, onChange, options, value }: {
  disabled?: boolean
  id: string
  label: string
  onChange: (value: T) => void
  options: { label: string; value: T }[]
  value: T
}) {
  const [open, setOpen] = useState(false)
  return <>
    <button id={id} className="picker-field" type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      <span>{options.find((option) => option.value === value)?.label}</span><span className="picker-arrow" aria-hidden="true">▾</span>
    </button>
    {open && <PickerDialog label={label} onClose={() => setOpen(false)}>
      <p className="eyebrow">{label}</p>
      <div className="picker-options">{options.map((option) => <button
        key={String(option.value)}
        type="button"
        className={option.value === value ? 'selected' : ''}
        data-current={option.value === value || undefined}
        aria-pressed={option.value === value}
        onClick={() => { setOpen(false); if (option.value !== value) onChange(option.value) }}
      ><span>{option.label}</span>{option.value === value && <span aria-hidden="true">✓</span>}</button>)}</div>
      <div className="dialog-actions"><button className="secondary-button" type="button" onClick={() => setOpen(false)}>Đóng</button></div>
    </PickerDialog>}
  </>
}
