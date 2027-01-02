import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { dialogMotion } from '../motion'

/** A small DayTrail popup that opens above a form or dialog to choose one value. */
export function PickerDialog({ children, label, onClose }: {
  children: ReactNode
  label: string
  onClose: () => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useLayoutEffect(() => dialogMotion(panelRef.current), [])

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    // A dialog underneath may already hold the page still; then it also releases it.
    const holdsPage = document.body.style.overflow !== 'hidden'
    if (holdsPage) document.body.style.overflow = 'hidden'
    const panel = panelRef.current
    ;(panel?.querySelector<HTMLElement>('[data-current="true"]') ?? panel)?.focus()
    // Captured first, so Escape or the phone's back button does not also close the dialog underneath.
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopImmediatePropagation()
        onCloseRef.current()
      } else if (event.key === 'Tab') {
        event.preventDefault()
        event.stopImmediatePropagation()
        const items = [...panel?.querySelectorAll<HTMLElement>('button:not(:disabled), [tabindex="0"]') ?? []]
        const index = items.indexOf(document.activeElement as HTMLElement)
        items[(index + (event.shiftKey ? -1 : 1) + items.length) % items.length]?.focus()
      }
    }
    window.addEventListener('keydown', handleKey, true)
    return () => {
      window.removeEventListener('keydown', handleKey, true)
      if (holdsPage) document.body.style.overflow = ''
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [])

  return createPortal(<div className="dialog-backdrop picker-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <div ref={panelRef} className="dialog-panel picker-panel" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>{children}</div>
  </div>, document.body)
}
