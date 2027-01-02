import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'
import { calm } from './motion'
import { isNativeApp } from './native/platform'

// Small answers to what the person does. Nothing here may delay or break the action itself,
// and everything that moves stays still for people who asked their device for less motion.

const COLORS = ['#f2b84b', '#8dbb6a', '#e0604f', '#4f93c4', '#b38bc9', '#496a42']

/** A light tap, or a fuller one when something is finished. Only phones can do this. */
export function haptic(kind: 'done' | 'tap' = 'tap') {
  if (!isNativeApp) return
  void (kind === 'done' ? Haptics.notification({ type: NotificationType.Success }) : Haptics.impact({ style: ImpactStyle.Light })).catch(() => undefined)
}

function layer() {
  const element = document.createElement('div')
  element.className = 'effect-layer'
  element.setAttribute('aria-hidden', 'true')
  document.body.append(element)
  return element
}

function piece(parent: HTMLElement, x: number, y: number, size: number, color: string, round: boolean) {
  const element = document.createElement('i')
  element.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${round ? size : size * .6}px;background:${color};border-radius:${round ? '50%' : '2px'}`
  parent.append(element)
  return element
}

const settle = (animations: Animation[], parent: HTMLElement) =>
  void Promise.allSettled(animations.map((animation) => animation.finished)).then(() => parent.remove())

/** A few sparks around a button that was just ticked. */
export function burst(target: Element | null | undefined) {
  if (!target || calm()) return
  const box = target.getBoundingClientRect()
  const parent = layer()
  settle(Array.from({ length: 10 }, (_, index) => {
    const angle = index / 10 * Math.PI * 2
    const reach = 24 + (index % 3) * 7
    return piece(parent, box.left + box.width / 2 - 3, box.top + box.height / 2 - 3, 6, COLORS[index % COLORS.length], true).animate([
      { opacity: 1, transform: 'translate(0, 0) scale(.4)' },
      { opacity: 1, offset: .6, transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach}px) scale(1)` },
      { opacity: 0, transform: `translate(${Math.cos(angle) * reach * 1.25}px, ${Math.sin(angle) * reach * 1.25}px) scale(.2)` },
    ], { duration: 560, easing: 'cubic-bezier(.2, .8, .3, 1)', fill: 'forwards' })
  }), parent)
}

/** Paper falling over the whole screen, for a day whose tasks are all done. */
export function celebrate() {
  haptic('done')
  if (calm()) return
  const parent = layer()
  const { innerHeight: height, innerWidth: width } = window
  settle(Array.from({ length: 54 }, (_, index) => {
    const size = 7 + Math.random() * 7
    const drift = (Math.random() - .5) * 180
    return piece(parent, Math.random() * width, -20, size, COLORS[index % COLORS.length], index % 4 === 0).animate([
      { opacity: 1, transform: 'translate(0, 0) rotate(0deg)' },
      { opacity: 1, offset: .8 },
      { opacity: 0, transform: `translate(${drift}px, ${height * (.75 + Math.random() * .4)}px) rotate(${(Math.random() - .5) * 1_200}deg)` },
    ], { delay: Math.random() * 450, duration: 1_500 + Math.random() * 1_100, easing: 'cubic-bezier(.25, .5, .6, 1)', fill: 'both' })
  }), parent)
}

/** The first of these places that is on screen now. */
function visible(selectors: string[]) {
  for (const selector of selectors) {
    for (const element of document.querySelectorAll(selector)) {
      const box = element.getBoundingClientRect()
      if (box.width > 0 && box.bottom > 0 && box.top < window.innerHeight) return { box, element }
    }
  }
  return undefined
}

/** A saved picture shrinks into the place where it can be found again; `look` is how it was saved. */
export function flyTo(picture: HTMLElement | null | undefined, selectors: string[], look?: Blob) {
  if (!picture || calm()) return
  const from = picture.getBoundingClientRect()
  const source = picture instanceof HTMLImageElement ? picture : undefined
  if (from.width === 0 || !source) return
  const parent = layer()
  const copy = document.createElement('img')
  const url = look && URL.createObjectURL(look)
  if (url) window.setTimeout(() => URL.revokeObjectURL(url), 3_000)
  copy.src = url ?? source.src
  copy.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`
  parent.append(copy)
  // The dialog that held the picture is gone by the next frame, so the place behind it can be measured.
  window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
    const target = visible(selectors)
    if (!target) return parent.remove()
    const { box, element } = target
    const x = box.left + box.width / 2 - from.left - from.width / 2
    const y = box.top + box.height / 2 - from.top - from.height / 2
    const scale = Math.max(.04, Math.min(box.width, box.height) / Math.max(from.width, from.height))
    const flight = copy.animate([
      { borderRadius: '36px', opacity: 1, transform: 'none' },
      { borderRadius: '60px', opacity: 1, offset: .55, transform: `translate(${x * .45}px, ${y * .3}px) scale(${(1 + scale) / 2.4}) rotate(-5deg)` },
      { borderRadius: '60px', opacity: .5, transform: `translate(${x}px, ${y}px) scale(${scale})` },
    ], { duration: 620, easing: 'cubic-bezier(.45, .05, .4, 1)', fill: 'forwards' })
    settle([flight], parent)
    void flight.finished.then(() => element.animate([{ scale: '1' }, { scale: '1.14' }, { scale: '1' }], { duration: 320, easing: 'ease-out' }), () => undefined)
  }))
}
