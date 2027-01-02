import type { ReactNode } from 'react'
import type { Mood } from '../moods/moods'
import type { Find, TrailDay } from './trail'

// Every drawing stands on (0, 0). Colours that change at night are --trail-* in styles.css.

const moodColors: Record<Mood, string> = { great: '#f2b84b', good: '#a9cf6c', okay: '#e6e2d0', low: '#8fb8d4', bad: '#e0927d' }

/** What grows in each season: peach blossom for Tết, green spring, flame trees in summer, gold in autumn, pines in winter. */
export function Tree({ month, size }: { month: number; size: number }) {
  if (month >= 11) return <g transform={`scale(${size})`}><path d="M-1.6 0h3.2v-6h-3.2z" fill="#7a5a41" /><path d="M0-34 9-18H5l7 13h-24l7-13h-4z" fill="#4d8060" /><path d="M0-34 9-18H5l7 13H0z" fill="#3e6c50" /></g>
  const [crown, light] = month <= 2 ? ['#e58fa3', '#f6c3cd'] : month <= 4 ? ['#79ab57', '#a5cf7d'] : month <= 7 ? ['#d2573f', '#ee8a5f'] : ['#d08a35', '#efbd62']
  return <g transform={`scale(${size})`}>
    <path d="M-1.8 0c.6-6 .4-10 0-15l1.8 4 2.4-5c-.8 6-.9 10-.6 16z" fill="#7a5a41" />
    <circle cx="-6" cy="-19" r="8" fill={crown} /><circle cx="7" cy="-20" r="7.5" fill={crown} /><circle cx="0" cy="-27" r="9" fill={crown} />
    <circle cx="-3" cy="-29" r="3.6" fill={light} /><circle cx="6" cy="-22" r="2.6" fill={light} /><circle cx="-8" cy="-21" r="2.4" fill={light} />
  </g>
}

const petals = ['#f4b9c4', '#fff6dd', '#f2c35a']
function Flower({ color, x }: { color: string; x: number }) {
  return <g transform={`translate(${x} 0)`}>
    <path d="M0 0v-9" stroke="#5f8f4c" strokeWidth="1.4" />
    {[0, 72, 144, 216, 288].map((turn) => <circle key={turn} cx="0" cy="-13" r="2.1" fill={color} transform={`rotate(${turn} 0 -10.4)`} />)}
    <circle cx="0" cy="-10.4" r="1.5" fill="#c98a2b" />
  </g>
}

const Flag = () => <g><path d="M0 0v-20" stroke="#7a5a41" strokeWidth="1.6" strokeLinecap="round" /><path d="M.6-20c4-2 6 2 11 0v7.5c-5 2-7-2-11 0z" fill="#e0603f" /></g>

const Star = () => <path d="m0-7 2 4.4 4.8.6-3.5 3.3.9 4.7L0 3.7-4.2 6l.9-4.700L-6.8-2l4.8-.6z" fill="#f2b84b" stroke="#fff6dd" strokeWidth="1" />

const findArt: Record<Find['kind'], ReactNode> = {
  bridge: <g><path d="M-17-3Q0-22 17-3" fill="none" stroke="#8a5f3c" strokeWidth="5" strokeLinecap="round" /><path d="M-17-12Q0-31 17-12M-17-3v-9M-8.5-10v-9M0-13v-8M8.5-10v-9M17-3v-9" fill="none" stroke="#a97a4f" strokeWidth="1.8" strokeLinecap="round" /><path d="M-13 2q3-3 6 0t6 0 6 0 6 0" fill="none" stroke="#7fb4cf" strokeWidth="2" strokeLinecap="round" /></g>,
  house: <g><path d="M-12 0v-15h24V0z" fill="#f3e3c3" /><path d="M-16-14 0-28l16 14z" fill="#b9573f" /><path d="M6-22v-8h4.500v12z" fill="#8d4634" /><path d="M-4 0v-9h7V0z" fill="#7a5a41" /><path d="M6-11h4v4H6z" fill="#f2b84b" /></g>,
  balloon: <g className="trail-float"><path d="M-3-16h6l-1 6h-4z" fill="#8a5f3c" /><path d="M-9-26-3-16M9-26 3-16" stroke="#8a5f3c" strokeWidth=".9" /><path d="M0-52c9 0 14 6 14 13S6-24 0-24s-14-8-14-15 5-13 14-13z" fill="#e0603f" /><path d="M0-52c4 0 6 6 6 13S3-24 0-24s-6-8-6-15 2-13 6-13z" fill="#f2c35a" /></g>,
  lighthouse: <g><path d="M-7 0-4.5-28h9L7 0z" fill="#fff6e6" /><path d="M-6.2-9h12.400l.5 5H-6.700zM-5.2-20H5.200l.5 5H-5.700z" fill="#d2573f" /><path d="M-5-34H5v6H-5z" fill="#f2b84b" /><path d="M-6.5-34 0-40l6.5 6z" fill="#3c5a4c" /><path className="trail-beam" d="M5-33l20-6v14l-20-3z" fill="#f8d98a" opacity=".55" /></g>,
  rainbow: <g fill="none" strokeWidth="3"><path d="M-21 0a21 21 0 0 1 42 0" stroke="#e0603f" /><path d="M-18 0a18 18 0 0 1 36 0" stroke="#f2b84b" /><path d="M-15 0a15 15 0 0 1 30 0" stroke="#8cbf63" /><path d="M-12 0a12 12 0 0 1 24 0" stroke="#7fb4cf" /></g>,
}

export const FindArt = ({ kind }: { kind: Find['kind'] }) => findArt[kind]

/** What one day left beside the path. */
export function DayArt({ day, month }: { day: TrailDay; month: number }) {
  const number = Number(day.date.slice(8))
  // Differs from tree to tree, but never from one visit to the next.
  const size = .82 + ((number * 7) % 5) * .07
  const flowers = Math.min(3, day.card?.imageCount ?? 0)
  return <>
    {day.find ? <g transform="translate(0 -11)">{findArt[day.find.kind]}</g> : day.card?.journalId && <g transform="translate(-6 -9)"><Tree month={month} size={size} /></g>}
    {day.allDone && <g transform="translate(13 -7)"><Flag /></g>}
    {Array.from({ length: flowers }, (_, index) => <g key={index} transform="translate(-9 23)"><Flower color={petals[(number + index) % petals.length]} x={index * 9} /></g>)}
    {day.card?.highlight && <g transform="translate(16 12)"><Star /></g>}
  </>
}

export function StopArt({ day }: { day: TrailDay }) {
  return day.lived
    ? <circle r="6.5" fill={day.mood ? moodColors[day.mood] : 'var(--trail-stop)'} stroke="var(--trail-edge)" strokeWidth="2" />
    : <circle r="2.8" fill="var(--trail-pebble)" />
}
