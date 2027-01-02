import { type CSSProperties, useSyncExternalStore } from 'react'
import { Tree } from './TrailArt'

// One place, seen in five seasons. The layers carry their own class names, so a screen can move them
// at different speeds and the picture gets depth.

type Season = { far: string; glow: string; mid: string; near: string; sky: [string, string]; sun: string }
const seasons: Record<'autumn' | 'spring' | 'summer' | 'tet' | 'winter', Season> = {
  tet: { sky: ['#f7c6bd', '#fdf1de'], glow: '#fff3d6', sun: '#ee8a5f', far: '#dcb8b0', mid: '#a9c98a', near: '#7fab64' },
  spring: { sky: ['#bfe0e6', '#f7f5dc'], glow: '#fffbe2', sun: '#f2c35a', far: '#a9cfb0', mid: '#8fbf78', near: '#639a55' },
  summer: { sky: ['#8ccbe3', '#fdeec3'], glow: '#fff6cf', sun: '#f2b84b', far: '#83bda3', mid: '#6bab62', near: '#468544' },
  autumn: { sky: ['#f6c486', '#fdf0d3'], glow: '#fff0c4', sun: '#e9803f', far: '#d6ab76', mid: '#c49a49', near: '#9a7136' },
  winter: { sky: ['#aec4d6', '#f5e8da'], glow: '#fff7ea', sun: '#f6d79b', far: '#a0b7c3', mid: '#789d8d', near: '#466f5c' },
}

function seasonOf(month: number) {
  return month <= 2 ? 'tet' : month <= 4 ? 'spring' : month <= 7 ? 'summer' : month <= 10 ? 'autumn' : 'winter'
}

/** What drifts through the air: blossom, leaves or snow. */
const drift = { tet: '#e58fa3', spring: '#fffdf2', summer: '#ffe9a3', autumn: '#d9782f', winter: '#ffffff' }

const wide = window.matchMedia('(min-aspect-ratio: 1/1)')
const watchShape = (listener: () => void) => {
  wide.addEventListener('change', listener)
  return () => wide.removeEventListener('change', listener)
}

export function Landscape({ className = '', lively = false, month }: { className?: string; lively?: boolean; month: number }) {
  const season = seasonOf(month)
  // A whole screen that is wider than tall shows more land to both sides instead of a cut-out of the middle.
  const broad = useSyncExternalStore(watchShape, () => wide.matches) && lively
  const { far, glow, mid, near, sky, sun } = seasons[season]
  const id = `sky-${month}${lively ? '-lively' : ''}`
  // The hills lie differently in each month, so twelve of them next to each other are twelve places.
  const lean = ((month * 5) % 7 - 3) * 9
  // On a broad screen the words stand in the middle, so the sun keeps to one side.
  const sunX = broad ? (month % 2 === 0 ? -40 : 440) : 110 + (month * 47) % 180
  const trees = Array.from({ length: (broad ? 9 : 4) + month % 3 }, (_, index) => ({ x: broad ? -180 + (index * 83 + month * 31) % 760 : 24 + (index * 83 + month * 31) % 352, y: 486 + (index * 29 + month * 13) % 40, size: 1.9 + ((index + month) % 4) * .35 })).sort((a, b) => a.y - b.y)
  return <div className={`landscape ${className}`} aria-hidden="true">
    <svg viewBox={broad ? '-200 120 800 520' : '0 0 400 700'} preserveAspectRatio="xMidYMax slice">
      <defs><linearGradient id={id} x2="0" y2="1"><stop stopColor={sky[0]} /><stop offset=".72" stopColor={sky[1]} /></linearGradient></defs>
      <rect x="-200" width="800" height="700" fill={`url(#${id})`} />
      <g className="land-sun"><circle cx={sunX} cy="262" r="62" fill={glow} opacity=".55" /><circle cx={sunX} cy="262" r="38" fill={sun} /></g>
      <g className="land-clouds" fill="#fffaf0" opacity=".8"><path d="M60 170a15 15 0 0 1 26-11 20 20 0 0 1 36 5 13 13 0 0 1 4 24H65a11 11 0 0 1-5-18z" /><path d="M262 118a11 11 0 0 1 19-8 15 15 0 0 1 27 4 10 10 0 0 1 3 18h-45a8 8 0 0 1-4-14z" /></g>
      <path className="land-far" d={`M-200 ${400 + lean}C-60 ${300 - lean} 60 ${330 + lean} 150 ${372 - lean}S330 ${300 + lean} 600 ${372 - lean}V720H-200z`} fill={far} />
      <path className="land-mid" d={`M-200 ${450 - lean}C-20 ${372 + lean} 130 ${428 - lean} 230 ${446 + lean}S430 ${400 - lean} 600 ${440 + lean}V720H-200z`} fill={mid} />
      <g className="land-near">
        <path d={`M-200 520C0 ${458 + lean / 2} 180 ${480 - lean / 2} 290 508S480 500 600 480V740H-200z`} fill={near} />
        <path d="M150 740c-8-70 128-76 120-128-4-30-66-34-58-64 4-18 40-18 46-36-40 6-76 22-74 46 3 30 54 32 50 58C228 664 42 668 70 740z" fill="#fffaf0" opacity=".92" />
        {trees.map(({ size, x, y }, index) => <g key={index} transform={`translate(${x} ${y})`}><g className="land-tree" style={{ animationDelay: `${.5 + index * .09}s` }}><Tree month={month} size={size} /></g></g>)}
      </g>
    </svg>
    {lively && <div className={`land-drift is-${season}`}>{Array.from({ length: 12 }, (_, index) => <i key={index} style={{ '--drift': drift[season], left: `${(index * 37 + 9) % 100}%`, animationDelay: `${-index * 1.3}s`, animationDuration: `${9 + index % 5 * 1.6}s` } as CSSProperties} />)}</div>}
  </div>
}
