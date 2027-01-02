import { leaveBehind } from './motion'

/**
 * Asks before a step that loses something. Replaces window.confirm, whose buttons
 * are always in English inside the phone app. Resolves false when dismissed.
 */
export function confirmAction(message: string, actionLabel: string, backLabel = 'Quay lại'): Promise<boolean> {
  return new Promise((resolve) => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const backdrop = document.createElement('div')
    backdrop.className = 'dialog-backdrop confirm-backdrop'
    const panel = document.createElement('div')
    panel.className = 'dialog-panel confirm-panel'
    panel.setAttribute('role', 'alertdialog')
    panel.setAttribute('aria-modal', 'true')
    panel.setAttribute('aria-labelledby', 'confirm-message')
    const text = document.createElement('p')
    text.id = 'confirm-message'
    text.textContent = message
    const actions = document.createElement('div')
    actions.className = 'dialog-actions'
    const back = document.createElement('button')
    back.type = 'button'
    back.className = 'secondary-button'
    back.textContent = backLabel
    const proceed = document.createElement('button')
    proceed.type = 'button'
    proceed.className = 'danger-button'
    proceed.textContent = actionLabel
    actions.append(back, proceed)
    panel.append(text, actions)
    backdrop.append(panel)

    function finish(confirmed: boolean) {
      window.removeEventListener('keydown', handleKey, true)
      leaveBehind(backdrop)
      backdrop.remove()
      if (previousFocus?.isConnected) previousFocus.focus()
      resolve(confirmed)
    }
    // Captured first, so Escape or the phone's back button does not also close the dialog underneath.
    function handleKey(event: KeyboardEvent) {
      if (event.key !== 'Escape' && event.key !== 'Tab') return
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.key === 'Escape') finish(false)
      else (document.activeElement === back ? proceed : back).focus()
    }
    window.addEventListener('keydown', handleKey, true)
    backdrop.addEventListener('mousedown', (event) => { if (event.target === backdrop) finish(false) })
    back.addEventListener('click', () => finish(false))
    proceed.addEventListener('click', () => finish(true))
    document.body.append(backdrop)
    back.focus()
  })
}
