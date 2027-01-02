import { type KeyboardEvent, type PointerEvent, type RefObject, useEffect, useRef, useState } from 'react'
import { haptic } from '../../effects'
import { findSticker } from '../stickers/stickers'
import type { PlacedSticker } from './paint'
import type { TagChoice } from './tags'

const limit = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const SMALLEST = .07
const LARGEST = .95

type Point = { x: number; y: number }
type Gesture = { from: PlacedSticker; kind: 'move' | 'turn'; pointers: Map<number, Point>; start: Map<number, Point> }

const middle = (points: Point[]) => ({ x: points.reduce((sum, point) => sum + point.x, 0) / points.length, y: points.reduce((sum, point) => sum + point.y, 0) / points.length })
const between = (from: Point, to: Point) => ({ angle: Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI, far: Math.hypot(to.x - from.x, to.y - from.y) })

/** The photo with stickers that can be dragged, resized and turned, and a line of text to swipe through. */
export function PhotoEditor({ caption, disabled, onCaption, onPlace, onRatio, onStars, onStickers, onTag, photoRef, place, ratio, stageRef, stars, stickers, tag, tags, url }: {
  caption: string
  disabled: boolean
  onCaption: (value: string) => void
  onPlace: (value: string) => void
  onRatio: (value: number) => void
  onStars: (value: number) => void
  onStickers: (change: (current: PlacedSticker[]) => PlacedSticker[]) => void
  onTag: (index: number) => void
  photoRef: RefObject<HTMLImageElement | null>
  place: string
  ratio: number
  stageRef: RefObject<HTMLDivElement | null>
  stars: number
  stickers: PlacedSticker[]
  tag: number
  tags: TagChoice[]
  url: string
}) {
  const [selected, setSelected] = useState<number>()
  const gestureRef = useRef<Gesture | undefined>(undefined)
  const update = (key: number, values: Partial<PlacedSticker>) => onStickers((current) => current.map((item) => item.key === key ? { ...item, ...values } : item))

  function begin(gesture: Gesture) {
    const from = stickers.find((item) => item.key === gesture.from.key)
    gestureRef.current = { ...gesture, from: from ?? gesture.from, start: new Map(gesture.pointers) }
  }

  function press(event: PointerEvent<HTMLDivElement>) {
    if (disabled) return
    const point = { x: event.clientX, y: event.clientY }
    const active = gestureRef.current
    if (active) {
      // A second finger anywhere on the photo turns and resizes the sticker under the first one.
      if (active.kind === 'turn' || active.pointers.size > 1) return
      event.currentTarget.setPointerCapture(event.pointerId)
      active.pointers.set(event.pointerId, point)
      return begin(active)
    }
    const target = event.target as HTMLElement
    const key = Number(target.closest<HTMLElement>('[data-sticker]')?.dataset.sticker ?? Number.NaN)
    const from = stickers.find((item) => item.key === key)
    if (!from) return target.closest('.photo-tags') ? undefined : setSelected(undefined)
    if (target.closest('.sticker-remove')) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setSelected(key)
    const pointers = new Map([[event.pointerId, point]])
    gestureRef.current = { from, kind: target.closest('.sticker-turn') ? 'turn' : 'move', pointers, start: new Map(pointers) }
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current
    const stage = stageRef.current?.getBoundingClientRect()
    if (!gesture?.pointers.has(event.pointerId) || !stage) return
    gesture.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const { from, kind } = gesture
    const now = [...gesture.pointers.values()]
    const start = [...gesture.start.values()]
    if (kind === 'turn') {
      const centre = { x: stage.left + from.x * stage.width, y: stage.top + from.y * stage.height }
      const before = between(centre, start[0])
      const after = between(centre, now[0])
      return update(from.key, { angle: from.angle + after.angle - before.angle, size: limit(from.size * after.far / Math.max(1, before.far), SMALLEST, LARGEST) })
    }
    const before = middle(start)
    const after = middle(now)
    const values: Partial<PlacedSticker> = { x: limit(from.x + (after.x - before.x) / stage.width, 0, 1), y: limit(from.y + (after.y - before.y) / stage.height, 0, 1) }
    if (now.length > 1 && start.length > 1) {
      const wide = between(start[0], start[1])
      const wider = between(now[0], now[1])
      values.angle = from.angle + wider.angle - wide.angle
      values.size = limit(from.size * wider.far / Math.max(1, wide.far), SMALLEST, LARGEST)
    }
    update(from.key, values)
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    const gesture = gestureRef.current
    if (!gesture?.pointers.delete(event.pointerId)) return
    if (gesture.pointers.size === 0) gestureRef.current = undefined
    else begin(gesture)
  }

  function remove(key: number) {
    haptic()
    setSelected(undefined)
    onStickers((current) => current.filter((item) => item.key !== key))
  }

  function nudge(event: KeyboardEvent<HTMLElement>, item: PlacedSticker) {
    const steps: Record<string, Partial<PlacedSticker>> = {
      ArrowDown: { y: limit(item.y + .02, 0, 1) }, ArrowLeft: { x: limit(item.x - .02, 0, 1) },
      ArrowRight: { x: limit(item.x + .02, 0, 1) }, ArrowUp: { y: limit(item.y - .02, 0, 1) },
      '+': { size: limit(item.size * 1.1, SMALLEST, LARGEST) }, '-': { size: limit(item.size / 1.1, SMALLEST, LARGEST) },
      '[': { angle: item.angle - 8 }, ']': { angle: item.angle + 8 },
    }
    if (event.key === 'Delete' || event.key === 'Backspace') remove(item.key)
    else if (steps[event.key]) update(item.key, steps[event.key])
    else return
    event.preventDefault()
  }

  const placeOf = (item: PlacedSticker, shape: number) => ({ aspectRatio: shape, left: `${item.x * 100}%`, top: `${item.y * 100}%`, transform: `translate(-50%, -50%) rotate(${item.angle}deg)`, width: `${item.size * shape * 100}%` })
  // The handles lie above every sticker and may stick out of the photo, so they can always be reached.
  const chosen = stickers.find((item) => item.key === selected)
  const chosenSticker = chosen && findSticker(chosen.name)
  return <>
    <div ref={stageRef} className="photo-stage" style={{ aspectRatio: ratio, width: `min(100%, calc(var(--photo-height) * ${ratio}))` }} onPointerDown={press} onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
      <div className="photo-frame">
      <img ref={photoRef} className="photo-picture" src={url} alt="Ảnh vừa chọn" draggable={false} onLoad={({ currentTarget: { naturalHeight, naturalWidth } }) => { if (naturalHeight) onRatio(naturalWidth / naturalHeight) }} />
      <TagStrip {...{ caption, disabled, onCaption, onPlace, onStars, onTag, place, stars, tag, tags }} />
      {stickers.map((item) => {
        const sticker = findSticker(item.name)
        return sticker && <div key={item.key} data-sticker={item.key} className="photo-sticker" style={placeOf(item, sticker.ratio)}>
          <button className="photo-sticker-picture" type="button" disabled={disabled} aria-label={`Nhãn ${sticker.label}. Kéo để di chuyển, phím cộng trừ để đổi cỡ, phím xóa để gỡ.`} onFocus={() => setSelected(item.key)} onKeyDown={(event) => nudge(event, item)}><img src={sticker.url} alt="" draggable={false} /></button>
        </div>
      })}
      </div>
      {chosen && chosenSticker && !disabled && <div data-sticker={chosen.key} className="photo-sticker photo-selection" style={placeOf(chosen, chosenSticker.ratio)}>
        <button className="sticker-remove" type="button" aria-label={`Gỡ nhãn ${chosenSticker.label}`} onClick={() => remove(chosen.key)}>×</button>
        <span className="sticker-turn" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M8 4H4v4M4 4l16 16M16 20h4v-4" /></svg></span>
      </div>}
    </div>
    <div className="tag-dots" role="group" aria-label="Dòng chữ trên ảnh">{tags.map((item, index) => <button key={item.label} type="button" disabled={disabled} aria-label={item.label} aria-pressed={index === tag} onClick={() => onTag(index)} />)}</div>
  </>
}

/** Swiping left or right changes what the line says, as in Locket. */
function TagStrip({ caption, disabled, onCaption, onPlace, onStars, onTag, place, stars, tag, tags }: {
  caption: string
  disabled: boolean
  onCaption: (value: string) => void
  onPlace: (value: string) => void
  onStars: (value: number) => void
  onTag: (index: number) => void
  place: string
  stars: number
  tag: number
  tags: TagChoice[]
}) {
  const stripRef = useRef<HTMLDivElement>(null)
  const shownRef = useRef(tag)
  useEffect(() => {
    const strip = stripRef.current
    if (!strip || shownRef.current === tag) return
    shownRef.current = tag
    strip.scrollTo({ behavior: 'smooth', left: tag * strip.clientWidth })
  }, [tag])
  const settleRef = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(settleRef.current), [])

  // Read once the strip rests, so a swipe over several lines counts as one change.
  function scrolled() {
    window.clearTimeout(settleRef.current)
    settleRef.current = window.setTimeout(() => {
      const strip = stripRef.current
      const index = strip ? Math.round(strip.scrollLeft / strip.clientWidth) : tag
      if (index === shownRef.current) return
      shownRef.current = index
      haptic()
      onTag(index)
    }, 90)
  }

  return <div ref={stripRef} className="photo-tags" onScroll={scrolled}>{tags.map((item, index) => <div key={item.label} className="photo-tag-slide" inert={index !== tag}>
    {item.kind === 'message' && <textarea className="photo-tag" aria-label="Chú thích" placeholder="Thêm lời nhắn" maxLength={500} rows={Math.min(4, Math.max(caption.split('\n').length, Math.ceil(caption.length / 27)))} style={{ width: `${Math.min(31, Math.max(15, caption.length + 4))}ch` }} value={caption} disabled={disabled} onChange={(event) => onCaption(event.target.value)} />}
    {item.kind === 'place' && <label className="photo-tag photo-place"><span aria-hidden="true">📍</span><input aria-label="Địa điểm" placeholder="Bạn đang ở đâu?" maxLength={60} style={{ width: `${Math.min(28, Math.max(15, place.length + 1))}ch` }} value={place} disabled={disabled} onChange={(event) => onPlace(event.target.value)} /></label>}
    {item.kind === 'stars' && <div className="photo-tag photo-stars" role="group" aria-label={`Chấm sao: ${stars}/5`}>{[1, 2, 3, 4, 5].map((value) => <button key={value} type="button" disabled={disabled} aria-label={`${value} sao`} aria-pressed={value <= stars} onClick={() => { haptic(); onStars(value === stars ? 0 : value) }}>★</button>)}</div>}
    {item.kind === 'fixed' && <span className="photo-tag" style={{ background: item.paper, color: item.ink }}>{item.text}</span>}
  </div>)}</div>
}
