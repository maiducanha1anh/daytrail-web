import { type PointerEvent, type RefObject, useRef } from 'react'
import { calm, EASE_OUT } from '../../motion'

const FAR_ENOUGH = 110
// Pixels in a millisecond: a short flick also closes.
const FAST_ENOUGH = .5

/** The bar on top of a sheet on a phone; pulling it down closes the sheet. */
export function SheetHandle({ onClose, panelRef }: { onClose: () => void; panelRef: RefObject<HTMLDivElement | null> }) {
  const dragRef = useRef<{ at: number; from: number; pointer: number } | undefined>(undefined)

  function start(event: PointerEvent<HTMLDivElement>) {
    if (dragRef.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { at: event.timeStamp, from: event.clientY, pointer: event.pointerId }
  }

  // Written straight to the element, so React does not draw the whole form again for every step.
  function pull(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    const panel = panelRef.current
    if (!panel || drag?.pointer !== event.pointerId) return
    const distance = event.clientY - drag.from
    panel.style.translate = `0 ${distance > 0 ? distance : distance / 8}px`
  }

  function release(event: PointerEvent<HTMLDivElement>, cancelled = false) {
    const drag = dragRef.current
    const panel = panelRef.current
    if (!panel || drag?.pointer !== event.pointerId) return
    dragRef.current = undefined
    const distance = event.clientY - drag.from
    if (!cancelled && (distance > FAR_ENOUGH || (distance > 24 && distance / Math.max(1, event.timeStamp - drag.at) > FAST_ENOUGH))) onClose()
    // Still here when there is something unsaved to ask about first, or when it was not pulled far enough.
    window.setTimeout(() => {
      if (!panel.isConnected) return
      const from = panel.style.translate
      panel.style.translate = ''
      if (from && !calm()) panel.animate([{ translate: from }, { translate: '0 0' }], { duration: 260, easing: EASE_OUT })
    }, 60)
  }

  return <div className="sheet-handle" aria-hidden="true" onPointerDown={start} onPointerMove={pull} onPointerUp={release} onPointerCancel={(event) => release(event, true)} />
}
