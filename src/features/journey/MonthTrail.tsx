import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { haptic } from '../../effects'
import { calm } from '../../motion'
import { MoodFace } from '../moods/MoodFace'
import { moodLabel } from '../moods/moods'
import { formatLocalDate, todayKey } from '../tasks/date'
import { finds, type TrailDay, trailLine, trailShape } from './trail'
import { DayArt, FindArt, StopArt } from './TrailArt'
import { useTrail } from './useTrail'

const WALK_MS = 2_600
const wide = window.matchMedia('(min-width: 761px)')
const watchWidth = (listener: () => void) => {
  wide.addEventListener('change', listener)
  return () => wide.removeEventListener('change', listener)
}
// The walk plays by itself the first time a month is opened, and after that only when asked for.
const walked = new Set<string>()

/** The month as a walk: each day that was lived leaves something beside the path. */
export function MonthTrail({ month, onOpenDay, onUnauthorized }: { month: string; onOpenDay: (date: string) => void; onUnauthorized: () => void }) {
  const days = useTrail(month, onUnauthorized)
  const today = todayKey()
  if (!days || month > today.slice(0, 7)) return null
  const isNow = month === today.slice(0, 7)
  if (!isNow && !days.some((day) => day.lived)) return null
  return <TrailScene days={days} isNow={isNow} month={month} onOpenDay={onOpenDay} reached={isNow ? Number(today.slice(8)) : days.length} />
}

function whatItHolds(day: TrailDay) {
  return [
    day.card?.journalId && 'có nhật ký',
    day.card && day.card.imageCount > 0 && `${day.card.imageCount} ảnh`,
    day.total > 0 && `xong ${day.completed}/${day.total} việc`,
  ].filter(Boolean).join(', ')
}

/** Clouds by day or stars by night, and grass between the rows, so a new month is not an empty field. */
function Scenery({ height, width }: { height: number; width: number }) {
  const grass = Array.from({ length: Math.round(width * height / 9_000) }, (_, index) => ({ x: 14 + (index * 137.5) % (width - 28), y: 112 + (index * 83.3) % (height - 130) }))
  return <>
    <g className="trail-stars" fill="#fff6dd">{Array.from({ length: Math.round(width / 26) }, (_, index) => <circle key={index} cx={(index * 97.3 + 20) % (width - 100)} cy={8 + (index * 17.7) % 32} r={index % 3 === 0 ? 1.4 : .9} />)}</g>
    <g className="trail-clouds" fill="#fffaf0" opacity=".8"><path d="M52 30a7 7 0 0 1 12-5 9 9 0 0 1 16 2 6 6 0 0 1 2 11H54a5 5 0 0 1-2-8z" /><path d={`M${width * .48} 22a5 5 0 0 1 9-3 7 7 0 0 1 12 2 4 4 0 0 1 1 8h-21a4 4 0 0 1-1-7z`} /></g>
    <path d={grass.map(({ x, y }) => `M${x.toFixed(1)} ${y.toFixed(1)}l-2.5-5m2.5 5v-6.5m0 6.5 2.5-5`).join('')} fill="none" stroke="var(--trail-far)" strokeWidth="1.4" strokeLinecap="round" />
  </>
}

function TrailScene({ days, isNow, month, onOpenDay, reached }: { days: TrailDay[]; isNow: boolean; month: string; onOpenDay: (date: string) => void; reached: number }) {
  const columns = useSyncExternalStore(watchWidth, () => wide.matches ? 11 : 7)
  const shape = trailShape(days.length, columns)
  const { stops, width, height } = shape
  const [walk, setWalk] = useState(() => walked.has(month) || calm() ? 0 : 1)
  const [chosen, setChosen] = useState<string>()
  const lineRef = useRef<SVGPathElement>(null)
  const sunRef = useRef<SVGGElement>(null)
  const number = Number(month.slice(5))
  const walkedLine = trailLine(stops, reached, columns)
  const end = stops[reached - 1]
  const lived = days.filter((day) => day.lived).length
  const next = finds.find((find) => find.days > lived)
  const nextPossible = next && isNow && next.days - lived <= days.length - reached + (days[reached - 1].lived ? 0 : 1)
  const picked = days.find((day) => day.date === chosen)

  useEffect(() => {
    walked.add(month)
    const line = lineRef.current
    const sun = sunRef.current
    if (walk === 0 || !line || !sun) return
    const total = line.getTotalLength()
    const startedAt = performance.now()
    let frame = 0
    const go = () => {
      const part = Math.min(1, (performance.now() - startedAt) / WALK_MS)
      const { x, y } = line.getPointAtLength(total * part)
      sun.setAttribute('transform', `translate(${x} ${y})`)
      if (part < 1) frame = requestAnimationFrame(go)
    }
    go()
    return () => cancelAnimationFrame(frame)
  }, [month, walk, walkedLine])

  const rise = (index: number) => walk > 0 ? { animationDelay: `${Math.round(index / reached * WALK_MS)}ms` } : undefined

  return <section className="month-trail content-card" aria-labelledby="month-trail-title">
    <div className="month-trail-heading">
      <div><h2 id="month-trail-title">Lối mòn tháng {number}</h2><p>{lived === 0 ? 'Viết một dòng, chụp một tấm hay xong một việc là con đường bắt đầu có cây, có hoa.' : `${lived} ngày đã để lại dấu trên đường.`}</p></div>
      {lived > 0 && !calm() && <button className="secondary-button compact" type="button" onClick={() => { haptic(); setChosen(undefined); setWalk((count) => count + 1) }}>Đi lại</button>}
    </div>
    <div className="month-trail-scene" style={{ aspectRatio: `${width} / ${height}` }}>
      <svg key={`${walk}-${columns}`} className={walk > 0 ? 'is-walking' : undefined} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <rect width={width} height={height} fill="var(--trail-ground)" />
        <rect width={width} height="74" fill="var(--trail-sky)" />
        <circle cx={width - 62} cy="34" r="15" fill="var(--trail-light)" />
        <path d={`M0 62C${width * .18} 34 ${width * .3} 40 ${width * .46} 58S${width * .8} 74 ${width} 46V92H0z`} fill="var(--trail-far)" />
        <path d={`M0 78C${width * .2} 58 ${width * .42} 62 ${width * .6} 74S${width * .88} 78 ${width} 66V110H0z`} fill="var(--trail-ground)" />
        <Scenery height={height} width={width} />
        <path d={trailLine(stops, days.length, columns)} fill="none" stroke="var(--trail-ahead)" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 9" />
        <path className="trail-line" ref={lineRef} d={walkedLine} pathLength="1" fill="none" stroke="var(--trail-path)" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
        {days.slice(0, reached).map((day, index) => <g key={day.date} transform={`translate(${stops[index].x} ${stops[index].y})`}><g className="trail-rise" style={rise(index)}><DayArt day={day} month={number} /><StopArt day={day} /></g></g>)}
        {isNow && <g ref={sunRef} transform={`translate(${end.x} ${end.y})`}><circle className="trail-glow" r="15" fill="#f2b84b" opacity=".35" /><circle r="8" fill="#f2b84b" stroke="#fffaf0" strokeWidth="2.5" /></g>}
        {!isNow && <g ref={sunRef} />}
      </svg>
      {days.slice(0, reached).map((day, index) => <button key={day.date} type="button" className="trail-stop" aria-pressed={chosen === day.date} aria-label={`${formatLocalDate(day.date)}${day.mood ? `, ${moodLabel(day.mood)}` : ''}${day.lived ? `, ${whatItHolds(day) || 'đã qua'}` : ', còn trống'}`} style={{ left: `${stops[index].x / width * 100}%`, top: `${stops[index].y / height * 100}%` }} onClick={() => { haptic(); setChosen(chosen === day.date ? undefined : day.date) }} />)}
    </div>
    {picked && <div className="trail-day" role="status" key={picked.date}>
      {picked.mood && <MoodFace mood={picked.mood} />}
      <div><strong>{formatLocalDate(picked.date, { weekday: 'long', day: 'numeric', month: 'numeric' })}</strong>
        {picked.find && <span>Bạn gặp {picked.find.name.toLowerCase()} ở đây, ngày thứ {picked.find.days} có dấu trong tháng.</span>}
        {picked.card?.excerpt && <q>{picked.card.excerpt}</q>}
        <span>{whatItHolds(picked) || (picked.mood ? moodLabel(picked.mood) : 'Ngày này còn để trống.')}</span></div>
      <button className="secondary-button compact" type="button" onClick={() => onOpenDay(picked.date)}>Mở ngày này</button>
    </div>}
    <div className="trail-finds">
      <ul aria-label="Những điều gặp trên đường">{finds.map((find) => {
        const found = find.days <= lived
        return <li key={find.kind} className={found ? 'is-found' : undefined}>{found ? <svg viewBox="-26 -54 52 60" aria-hidden="true"><FindArt kind={find.kind} /></svg> : <span aria-hidden="true">?</span>}<small>{found ? find.name : `${find.days} ngày`}</small></li>
      })}</ul>
      {nextPossible && <p>Thêm {next.days - lived} ngày có dấu nữa, bạn sẽ gặp một điều mới trên đường. Không cần liên tục.</p>}
    </div>
    <details className="trail-help"><summary>Mỗi thứ trên đường là gì?</summary><p>Cây là ngày có nhật ký, hoa là ảnh bạn chụp, lá cờ là ngày xong hết việc, ngôi sao là ký ức nổi bật. Màu của chấm tròn là tâm trạng ngày hôm đó. Cây đổi theo mùa trong năm.</p></details>
  </section>
}
