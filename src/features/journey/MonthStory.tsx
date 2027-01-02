import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { calm } from '../../motion'
import { showDarkScreen } from '../../theme'
import { loadImage } from '../media/images'
import { PrivateImage } from '../media/PrivateImage'
import { MoodFace } from '../moods/MoodFace'
import { formatLocalDate } from '../tasks/date'
import { Landscape } from './Landscape'
import { type Scene, scenesOf } from './story'
import { useTrail } from './useTrail'

// Longer than a tap: the finger is holding the scene still to look at it.
const HOLD_MS = 280

/** Steps into a month: its landscape opens, and its days pass by one after another. */
export function MonthStory({ month, onClose, onUnauthorized, title }: { month: string; onClose: () => void; onUnauthorized: () => void; title?: string }) {
  const days = useTrail(month, onUnauthorized)
  const scenes = useMemo(() => scenesOf(days), [days])
  const [index, setIndex] = useState(0)
  const [held, setHeld] = useState(false)
  const [stopped, setStopped] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  const screenRef = useRef<HTMLDivElement>(null)
  const [year, number] = month.split('-').map(Number)
  const scene = scenes[Math.min(index, scenes.length - 1)]
  const name = title || `Tháng ${number}`
  const last = index >= scenes.length - 1
  const waiting = !days

  const step = (by: number) => setIndex((current) => Math.max(0, Math.min(scenes.length - 1, current + by)))

  const keysRef = useRef<(key: string) => void>(() => undefined)
  useEffect(() => {
    keysRef.current = (key) => {
      if (key === 'Escape') onClose()
      else if (key === 'ArrowRight') step(1)
      else if (key === 'ArrowLeft') step(-1)
    }
  })
  useEffect(() => {
    const before = document.activeElement
    const overflow = document.body.style.overflow
    const listen = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        // Keeps the keyboard inside this screen.
        const buttons = [...screenRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? []]
        const edge = event.shiftKey ? buttons[0] : buttons.at(-1)
        if (document.activeElement === edge || !screenRef.current?.contains(document.activeElement)) {
          event.preventDefault()
          ;(event.shiftKey ? buttons.at(-1) : buttons[0])?.focus()
        }
      } else keysRef.current(event.key)
    }
    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', listen)
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', listen)
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [])

  const dim = scene.kind === 'day' && Boolean(scene.day.card?.images.length)
  useEffect(() => dim ? showDarkScreen() : undefined, [dim])

  // The next photo is fetched while this scene is still showing.
  useEffect(() => {
    const next = scenes[index + 1]
    const image = next?.kind === 'day' ? next.day.card?.images[0] : undefined
    if (image) loadImage(image.fullUrl).catch(() => undefined)
  }, [index, scenes])

  return createPortal(<div ref={screenRef} className={`month-story${held || stopped || waiting ? ' is-held' : ''}${dim ? ' is-dim' : ''}`} role="dialog" aria-modal="true" aria-label={`${name}, ${year}`}>
    <div className="story-world"><Landscape month={number} lively /></div>
    <div className={`story-scene is-${scene.kind}`} key={index} aria-live="polite"><SceneView name={name} onUnauthorized={onUnauthorized} scene={scene} year={year} days={days?.filter((day) => day.lived).length} /></div>

    {index > 0 && <SideButton className="is-back" label="Cảnh trước" onHold={setHeld} onTap={() => step(-1)} />}
    {!last && <SideButton className="is-next" label="Cảnh tiếp theo" onHold={setHeld} onTap={() => step(1)} />}
    <div className="story-top">
      <div className="story-bars" aria-hidden="true">{scenes.map((item, position) => <span key={position} className={position < index ? 'is-past' : position === index ? 'is-now' : ''}><i onAnimationEnd={() => { if (!last && !calm()) step(1) }} /></span>)}</div>
      <div className="story-tools"><span>{name}, {year}</span>
        {!last && !calm() && <button type="button" aria-label={stopped ? 'Chạy tiếp' : 'Tạm dừng'} onClick={() => setStopped(!stopped)}><svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">{stopped ? <path d="M8 5.5v13l11-6.5z" /> : <path d="M7 5h3.500v14H7zM13.5 5H17v14h-3.500z" />}</svg></button>}
        <button ref={closeRef} type="button" aria-label="Đóng" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg></button></div>
    </div>
    {last && days && <div className="story-end-actions"><button type="button" className="story-button" onClick={onClose}>Ở lại tháng này</button><button type="button" className="story-button is-quiet" onClick={() => setIndex(0)}>Xem lại từ đầu</button></div>}
  </div>, document.body)
}

/** Half of the screen: a tap moves on, holding keeps the scene still. */
function SideButton({ className, label, onHold, onTap }: { className: string; label: string; onHold: (held: boolean) => void; onTap: () => void }) {
  const pressedAtRef = useRef(0)
  return <button type="button" className={`story-side ${className}`} aria-label={label}
    onClick={(event) => {
      // A click made with the keyboard has no press before it.
      if (event.detail === 0 || event.timeStamp - pressedAtRef.current < HOLD_MS) onTap()
    }}
    onContextMenu={(event) => event.preventDefault()}
    onPointerCancel={() => onHold(false)}
    onPointerDown={(event) => { pressedAtRef.current = event.timeStamp; onHold(true) }}
    onPointerLeave={() => onHold(false)}
    onPointerUp={() => onHold(false)} />
}

function SceneView({ days, name, onUnauthorized, scene, year }: { days?: number; name: string; onUnauthorized: () => void; scene: Scene; year: number }) {
  if (scene.kind === 'gate') return <div className="story-title"><p>{year}</p><h2>{name}</h2><p>{days === undefined ? 'Đang mở cửa…' : days === 0 ? 'Con đường còn mới nguyên.' : `${days} ngày bạn đã đi qua`}</p></div>
  if (scene.kind === 'mood') {
    const most = scene.counts.reduce((best, item) => item.days > best.days ? item : best)
    // The same share of each mood as in the month, and never so many that the faces cover each other.
    const all = scene.counts.reduce((sum, item) => sum + item.days, 0)
    const faces = scene.counts.flatMap((item) => Array.from({ length: Math.max(1, Math.round(item.days / Math.max(1, all / 11))) }, () => item.mood))
    const mixed = faces.map((_, position) => faces[(position * 5) % faces.length] ?? most.mood)
    return <><div className="story-moods" aria-hidden="true">{(faces.length % 5 === 0 ? faces : mixed).map((mood, position) => <span key={position} style={{ left: `${6 + (position % 4) * 23 + (Math.floor(position / 4) % 2) * 9}%`, top: `${15 + Math.floor(position / 4) * 13 + (position % 3) * 2}%`, animationDelay: `${position * .16}s` }}><MoodFace mood={mood} /></span>)}</div>
      <div className="story-title is-low"><p>Bầu trời tháng này</p><h2>{most.label}</h2><p>{scene.counts.map((item) => `${item.days} ngày ${item.label.toLowerCase()}`).join(', ')}</p></div></>
  }
  if (scene.kind === 'end') {
    const kept = [scene.journals > 0 && [scene.journals, 'trang nhật ký'], scene.photos > 0 && [scene.photos, 'tấm ảnh'], scene.done > 0 && [scene.done, 'việc đã xong']].filter((item) => item !== false)
    return <div className="story-title"><p>{name} giữ lại cho bạn</p>{kept.length > 0 ? <ul className="story-counts">{kept.map(([count, label], position) => <li key={label} style={{ animationDelay: `${.25 + position * .18}s` }}><strong>{count}</strong>{label}</li>)}</ul> : <h2>Một khởi đầu</h2>}</div>
  }
  const { card, date } = scene.day
  const image = card?.images[0]
  const words = card?.excerpt || image?.caption
  const label = <p className="story-date">{card?.highlight && <b>★ Nổi bật</b>}{formatLocalDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
  if (!image) return <div className="story-page">{label}<q>{words}</q></div>
  return <>
    <div className="story-photo"><PrivateImage path={image.fullUrl} preview={image.thumbnailUrl} alt={image.caption || `Ảnh ngày ${formatLocalDate(date)}`} onUnauthorized={onUnauthorized} />{card && card.images.length > 1 && <div className="story-more" aria-hidden="true">{card.images.slice(1, 3).map((item) => <PrivateImage key={item.id} path={item.thumbnailUrl} alt="" onUnauthorized={onUnauthorized} showRetry={false} />)}</div>}</div>
    <div className="story-words">{label}{words && <q>{words}</q>}</div>
  </>
}
