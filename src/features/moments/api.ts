import { ApiError, apiRequest } from '../../api'
import { keptAnswer } from '../../kept'
import type { MediaAsset } from '../media/types'

export type MomentDay = { coverImageId: string | null; date: string; images: MediaAsset[] }

export type MomentCover = { date: string; image: MediaAsset; imageCount: number }
export type MomentPage = { days: MomentDay[]; nextBefore: string | null }

const coversPath = (month: string) => `/api/moments/covers?month=${encodeURIComponent(month)}`
const dayPath = (date: string) => `/api/moments/${encodeURIComponent(date)}/images`
const listPath = (before?: string) => `/api/moments${before ? `?before=${encodeURIComponent(before)}` : ''}`

export const momentApi = {
  keptCovers(month: string) {
    return keptAnswer<{ covers: MomentCover[] }>(coversPath(month))?.covers
  },
  keptDay(date: string) {
    return keptAnswer<MomentDay>(dayPath(date))
  },
  keptList() {
    return keptAnswer<MomentPage>(listPath())
  },
  covers(month: string, signal?: AbortSignal) {
    return apiRequest<{ covers: MomentCover[] }>(coversPath(month), { signal })
  },
  day(date: string, signal?: AbortSignal) {
    return apiRequest<MomentDay>(dayPath(date), { signal })
  },
  chooseCover(date: string, imageId: string) {
    return apiRequest<MomentDay>(`/api/moments/${encodeURIComponent(date)}/cover`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageId }),
    })
  },
  list(before?: string, signal?: AbortSignal) {
    return apiRequest<MomentPage>(listPath(before), { signal })
  },
}

export function momentErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) {
    if (error.kind === 'network') return 'Không thể kết nối đến DayTrail. Hãy kiểm tra mạng rồi thử lại.'
    if (error.status === 503) return 'DayTrail đang tạm gián đoạn. Hãy thử lại sau ít phút.'
    if (error.status === 429) return 'DayTrail đang xử lý nhiều ảnh. Hãy chờ một chút rồi thử lại.'
    return error.message
  }
  return fallback
}
