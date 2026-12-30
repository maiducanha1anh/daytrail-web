import type { ReactNode } from 'react'
import type { Mood } from './moods'

const eyes = <><circle cx="9" cy="10" r="1.2" fill="#234438" stroke="none" /><circle cx="15" cy="10" r="1.2" fill="#234438" stroke="none" /></>
const faces: Record<Mood, { color: string; face: ReactNode }> = {
  great: { color: '#f2b84b', face: <><path d="M7.8 10.4q1.2-1.6 2.4 0M13.8 10.4q1.2-1.6 2.4 0" /><path d="M7.8 13.4h8.4a4.2 4.2 0 0 1-8.4 0Z" fill="#234438" /></> },
  good: { color: '#b9d583', face: <>{eyes}<path d="M8.2 14q3.8 3.6 7.6 0" /></> },
  okay: { color: '#d9d6c5', face: <>{eyes}<path d="M8.6 15h6.8" /></> },
  low: { color: '#a5c3d6', face: <>{eyes}<path d="M8.4 16q3.6-3 7.2 0" /></> },
  bad: { color: '#e0a493', face: <><path d="M7.6 9.2l2.6 1.4M16.4 9.2l-2.6 1.4" /><path d="M8.4 16.2q3.6-3.4 7.2 0" /></> },
}

export function MoodFace({ mood }: { mood: Mood }) {
  return <svg className="mood-face" viewBox="0 0 24 24" fill="none" stroke="#234438" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10.5" fill={faces[mood].color} stroke="none" />{faces[mood].face}
  </svg>
}
