import { PrivateImage } from '../media/PrivateImage'
import { todayKey } from '../tasks/date'
import { Landscape } from './Landscape'
import type { JourneyYearResponse } from './types'

/** A year as twelve doors. Each one looks out on its own season; a month with memories stands open. */
export function YearDoors({ data, onEnter, onUnauthorized }: {
  data: JourneyYearResponse
  onEnter: (month: number, door: HTMLElement) => void
  onUnauthorized: () => void
}) {
  const now = todayKey().slice(0, 7)
  return <div className="year-doors">{data.months.map((album) => {
    const key = `${data.year}-${String(album.month).padStart(2, '0')}`
    const open = album.dayCount > 0
    const state = open ? `${album.dayCount} ngày đã lưu` : key > now ? 'Chưa tới' : 'Chưa có ký ức'
    return <button key={album.month} type="button" className={`year-door${open ? ' is-open' : ''}${key === now ? ' is-now' : ''}`} disabled={key > now} style={{ animationDelay: `${album.month * 35}ms` }} onClick={(event) => onEnter(album.month, event.currentTarget)}>
      <span className="door-frame">
        <Landscape month={album.month} />
        {album.coverImage && <span className="door-photo"><PrivateImage path={album.coverImage.thumbnailUrl} alt="" onUnauthorized={onUnauthorized} showRetry={false} /></span>}
        <span className="door-leaf is-left" /><span className="door-leaf is-right" />
      </span>
      <strong>{album.customTitle || `Tháng ${album.month}`}</strong><small>{key === now && !open ? 'Đang bắt đầu' : state}</small>
    </button>
  })}</div>
}
