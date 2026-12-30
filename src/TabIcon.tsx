import type { ReactNode } from 'react'

// Lines use the text colour. .icon-soft and .icon-sun are filled only on the current tab (see styles.css).
const drawings: Record<string, ReactNode> = {
  'Hôm nay': <><path className="icon-sun" d="M6.5 16a5.5 5.5 0 0 1 11 0z" /><path d="M12 4.5v2.5M4.8 8.3l1.7 1.7M19.2 8.3l-1.7 1.7M3 16h18M7 19.5h10" /></>,
  'Lịch': <><rect className="icon-soft" x="4" y="5.5" width="16" height="15" rx="3.5" /><path d="M4 10.2h16M8.5 3.5v4M15.5 3.5v4" /><rect className="icon-sun" x="12.8" y="13" width="4.2" height="4.2" rx="1.2" /></>,
  'Khoảnh khắc': <><rect className="icon-soft" x="8" y="3.5" width="12" height="14" rx="2" transform="rotate(9 14 10)" /><rect className="icon-paper" x="4" y="6" width="12.5" height="15" rx="2" transform="rotate(-6 10 13)" /><path d="M6.3 15.7l3-3.3 2.2 2 1.4-1.3 2.2 1.7" /><circle className="icon-sun icon-dot" cx="12.6" cy="10.4" r="1.3" /></>,
  'Chụp': <><path d="M4 9.5A2.5 2.5 0 0 1 6.5 7h1.2l1.5-2.2h5.6L16.3 7h1.2A2.5 2.5 0 0 1 20 9.5v7a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" /><circle className="icon-sun" cx="12" cy="13" r="3.3" /></>,
  'Hành trình': <><path d="M6 20.5h9.5a3.3 3.3 0 0 0 0-6.6h-6a3.1 3.1 0 0 1 0-6.2H12" /><circle className="icon-dot" cx="5" cy="20.5" r="1.2" /><path className="icon-sun" d="M15.5 11V3.2l5 2.3-5 2.3" /></>,
}

export function TabIcon({ name }: { name: string }) {
  const drawing = drawings[name]
  return drawing ? <svg className="tab-icon" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{drawing}</svg> : null
}
