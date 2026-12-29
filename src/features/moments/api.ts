import { ApiError, apiRequest } from '../../api'
import type { MediaAsset } from '../media/types'

export type MomentDay = { coverImageId: string | null; date: string; images: MediaAsset[] }

export const momentApi = {
  covers(month: string, signal?: AbortSignal) {
    return apiRequest<{ covers: { date: string; image: MediaAsset; imageCount: number }[] }>(`/api/moments/covers?month=${encodeURIComponent(month)}`, { signal })
  },
  day(date: string, signal?: AbortSignal) {
    return apiRequest<MomentDay>(`/api/moments/${encodeURIComponent(date)}/images`, { signal })
  },
  chooseCover(date: string, imageId: string) {
    return apiRequest<MomentDay>(`/api/moments/${encodeURIComponent(date)}/cover`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageId }),
    })
  },
  list(before?: string, signal?: AbortSignal) {
    return apiRequest<{ days: MomentDay[]; nextBefore: string | null }>(`/api/moments${before ? `?before=${encodeURIComponent(before)}` : ''}`, { signal })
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
