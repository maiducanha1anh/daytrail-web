import { useLayoutEffect, useRef } from 'react'
import { flushSync } from 'react-dom'

// How things come and go. Everything moves only what the graphics chip can move by itself (place, size
// and see-through-ness), and nothing moves for people who asked their device for less motion.

// The same curves as in styles.css.
export const EASE_OUT = 'cubic-bezier(.23, 1, .32, 1)'
const SWAP_GUARD_MS = 50

export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Leaves a picture of a closing dialog behind, which slides away while the page underneath already works.
 * Answers with a function that takes the picture away at once.
 */
export function leaveBehind(backdrop: HTMLElement | null | undefined) {
  const nothing = () => undefined
  if (!backdrop?.isConnected || document.documentElement.classList.contains('is-morphing')) return nothing
  const ghost = backdrop.cloneNode(true) as HTMLElement
  ghost.classList.add('is-leaving')
  ghost.inert = true
  ghost.setAttribute('aria-hidden', 'true')
  // It is only a picture: nothing may find it by name, play in it or read it out.
  for (const element of [ghost, ...ghost.querySelectorAll('[id], [role], [aria-modal], [aria-labelledby], [data-sticker]')]) {
    for (const name of ['id', 'role', 'aria-modal', 'aria-labelledby', 'data-sticker']) element.removeAttribute(name)
  }
  const typed = backdrop.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([type="file"]), textarea')
  ghost.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([type="file"]), textarea').forEach((field, index) => { field.value = typed[index]?.value ?? '' })
  for (const video of ghost.querySelectorAll('video')) video.replaceWith(document.createElement('span'))
  // Next to the dialog, so the same styles apply to both.
  backdrop.after(ghost)
  const [from, to] = [backdrop.querySelector('.dialog-panel'), ghost.querySelector('.dialog-panel')]
  if (from && to) to.scrollTop = from.scrollTop
  const remove = () => ghost.remove()
  ghost.addEventListener('animationend', (event) => { if (event.target === ghost) remove() })
  // In case the animation never runs, for example while the app is hidden.
  window.setTimeout(remove, 600)
  return remove
}

let removeGhost: (() => void) | undefined

/** For a dialog that React shows: call once it is on the page, and the answer just before it goes. */
export function dialogMotion(panel: HTMLElement | null) {
  const openedAt = performance.now()
  // One dialog took the place of another, such as the next photo: that is a change of content, not a new sheet.
  if (removeGhost) {
    removeGhost()
    panel?.parentElement?.classList.add('is-swapped')
  }
  return () => {
    if (performance.now() - openedAt < SWAP_GUARD_MS) return
    const remove = leaveBehind(panel?.parentElement)
    removeGhost = remove
    queueMicrotask(() => { if (removeGhost === remove) removeGhost = undefined })
  }
}

/** Something new in the same place comes in from the side it lies on: -1 is earlier, 1 is later. */
export function slideIn(element: Element | null | undefined, direction: number, distance = 22) {
  if (!element || calm()) return
  element.animate([{ opacity: 0, transform: `translateX(${Math.sign(direction) * distance}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE_OUT })
}

/** Grows a small picture into the big one, or back. `target` finds the picture after the change. */
export function morph(from: HTMLElement | null | undefined, change: () => void, target: () => HTMLElement | null | undefined) {
  if (!from || calm() || !('startViewTransition' in document)) return change()
  const root = document.documentElement
  let to: HTMLElement | null | undefined
  from.style.viewTransitionName = 'photo'
  root.classList.add('is-morphing')
  const transition = document.startViewTransition(() => {
    flushSync(change)
    from.style.viewTransitionName = ''
    to = target()
    if (to) to.style.viewTransitionName = 'photo'
  })
  // The browser may refuse, for example while the page is hidden; the change itself has then still been made.
  transition.ready.catch(() => undefined)
  void transition.finished.catch(() => undefined).then(() => {
    if (to) to.style.viewTransitionName = ''
    root.classList.remove('is-morphing')
  })
}

/** The small picture of a photo, if it can be seen on the page now. */
export function photoTile(id: string) {
  const tile = document.querySelector<HTMLElement>(`[data-photo="${id}"]`)
  const box = tile?.getBoundingClientRect()
  return box && box.bottom > 0 && box.top < window.innerHeight && box.right > 0 && box.left < window.innerWidth ? tile : undefined
}

export const openPhoto = () => document.querySelector<HTMLElement>('.moment-stage')

/** Slides the element in whenever its place in a row changes, such as the month shown or the tab chosen. */
export function useSlideIn(find: () => Element | null | undefined, position: number) {
  const lastRef = useRef(position)
  const findRef = useRef(find)
  useLayoutEffect(() => { findRef.current = find })
  useLayoutEffect(() => {
    const before = lastRef.current
    lastRef.current = position
    if (before !== position) slideIn(findRef.current(), position - before)
  }, [position])
}
