import { apiRequest } from '../../api'
import { keepAnswer, keptAnswer } from '../../kept'

type StickerDays = { days: { date: string; stickers: string[] }[] }
const dayPath = (date: string) => `/api/stickers?${new URLSearchParams({ from: date, to: date })}`

export const DAY_STICKERS_MAX = 12

export const stickerApi = {
  keptDay: (date: string) => keptAnswer<StickerDays>(dayPath(date))?.days[0]?.stickers,
  async day(date: string, signal?: AbortSignal) {
    return (await apiRequest<StickerDays>(dayPath(date), { signal })).days[0]?.stickers ?? []
  },
  async set(date: string, stickers: string[]) {
    await apiRequest(`/api/stickers/${encodeURIComponent(date)}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stickers }),
    })
    keepAnswer(dayPath(date), { days: stickers.length > 0 ? [{ date, stickers }] : [] } satisfies StickerDays)
  },
}
