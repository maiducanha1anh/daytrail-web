const paths = {
  'Hôm nay': 'M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z',
  'Lịch': 'M5 6.5h14V20H5zM5 10.5h14M9 4v4M15 4v4',
  'Khoảnh khắc': 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9h.01',
  'Chụp': 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
  'Hành trình': 'M6 4.5h12V20l-6-3.5L6 20z',
}

export function TabIcon({ name }: { name: string }) {
  const path = paths[name as keyof typeof paths]
  return path ? <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg> : null
}
