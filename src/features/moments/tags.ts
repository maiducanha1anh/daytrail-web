import { formatLocalDate, todayKey } from '../tasks/date'

/** What can stand at the bottom of a photo. The message is the caption; the others become part of the picture. */
export type TagChoice = { ink: string; kind: 'fixed' | 'message' | 'place' | 'stars'; label: string; paper: string; text: string }

const DARK = 'rgba(20, 30, 25, .66)'
const fixed = (label: string, text: string, paper = DARK, ink = '#ffffff'): TagChoice => ({ ink, kind: 'fixed', label, paper, text })

function greeting(hour: number) {
  if (hour < 11) return fixed('Lời chào', '☀️ Chào ngày mới nè', '#e8891c')
  if (hour < 14) return fixed('Lời chào', '🍚 Trưa nay thế này', '#d98436')
  if (hour < 18) return fixed('Lời chào', '🌤️ Một chiều nhẹ nhàng', '#4f93c4')
  return fixed('Lời chào', '🌙 Tối nay thật yên', '#3d4a7a')
}

/** `takenAt` is missing when nobody knows when an older picture was taken. */
export function tagChoices(date: string, takenAt: Date | undefined): TagChoice[] {
  const two = (value: number) => String(value).padStart(2, '0')
  return [
    { ink: '#ffffff', kind: 'message', label: 'Chú thích', paper: DARK, text: '' },
    { ink: '#f7c64f', kind: 'stars', label: 'Chấm sao', paper: DARK, text: '' },
    { ink: '#ffffff', kind: 'place', label: 'Địa điểm', paper: DARK, text: '' },
    ...(takenAt ? [fixed('Giờ chụp', `🕘 ${two(takenAt.getHours())}:${two(takenAt.getMinutes())}`)] : []),
    fixed('Ngày', `📅 ${formatLocalDate(date, { day: 'numeric', month: 'long', weekday: 'long' })}`),
    ...(takenAt && date === todayKey() ? [greeting(takenAt.getHours())] : []),
    fixed('Trang phục', '🕶️ Đồ hôm nay', '#f4f1e8', '#234438'),
    fixed('Nhớ quá', '🥰 Nhớ quá trời', '#d9382c'),
    fixed('Ăn uống', '😋 Ngon xỉu', '#c4622d'),
    fixed('Làm việc', '💪 Đang cố gắng', '#496a42'),
    fixed('Bạn bè', '🫶 Đi cùng người thương', '#c75f86'),
  ]
}
