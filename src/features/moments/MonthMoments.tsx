import { useEffect, useState } from 'react'
import { useSlideIn } from '../../motion'
import { ApiError } from '../../api'
import { useAutoRetry } from '../../useAutoRetry'
import { PrivateImage } from '../media/PrivateImage'
import { formatLocalDate, moveToMonth, parseLocalDate, todayKey } from '../tasks/date'
import { momentApi, momentErrorMessage, type MomentCover } from './api'

/** One picture per day, so a whole month fits on the screen however many photos were taken. */
export function MonthMoments({ onOpenDay, onUnauthorized, revision }: {
  onOpenDay: (date: string) => void
  onUnauthorized: () => void
  revision: string
}) {
  const [anchor, setAnchor] = useState(todayKey)
  const month = anchor.slice(0, 7)
  const [loaded, setLoaded] = useState<{ covers: MomentCover[]; month: string }>()
  const [failure, setFailure] = useState<{ message: string; month: string }>()
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    momentApi.covers(month, controller.signal).then(({ covers }) => {
      if (controller.signal.aborted) return
      setLoaded({ covers, month })
      setFailure(undefined)
    }).catch((caught: unknown) => {
      if (controller.signal.aborted) return
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setFailure({ message: momentErrorMessage(caught, 'Chưa thể tải khoảnh khắc. Hãy thử lại.'), month })
    })
    return () => controller.abort()
  }, [month, onUnauthorized, reload, revision])

  const covers = loaded?.month === month ? loaded.covers : momentApi.keptCovers(month)
  const error = failure?.month === month ? failure.message : undefined
  useAutoRetry(error !== undefined, () => setReload((value) => value + 1))
  const total = covers?.reduce((sum, cover) => sum + cover.imageCount, 0) ?? 0
  const [year, number] = month.split('-').map(Number)
  useSlideIn(() => document.querySelector('.moment-month > :last-child'), year * 12 + number)
  return <section className="moment-month" aria-labelledby="moment-month-title">
    <div className="calendar-period-nav">
      <button className="icon-button" type="button" onClick={() => setAnchor(moveToMonth(anchor, -1))} aria-label="Tháng trước">‹</button>
      <h2 id="moment-month-title">Tháng {number}, {year}</h2>
      <button className="icon-button" type="button" disabled={month >= todayKey().slice(0, 7)} onClick={() => setAnchor(moveToMonth(anchor, 1))} aria-label="Tháng sau">›</button>
    </div>
    {error && <div className="load-error" role="alert"><p>{error}</p><button className="secondary-button" type="button" onClick={() => setReload((value) => value + 1)}>Thử lại</button></div>}
    {!covers && !error && <div className="loading-block" aria-live="polite" aria-busy="true"><span className="spinner" aria-hidden="true" /><span>Đang tải khoảnh khắc…</span></div>}
    {covers?.length === 0 && <div className="content-card empty-state"><h3>Tháng này chưa có khoảnh khắc</h3><p>Bấm mũi tên để xem tháng khác.</p></div>}
    {covers && covers.length > 0 && <>
      <p className="moment-month-total">{covers.length} ngày, {total} khoảnh khắc</p>
      <div className="moment-grid">{[...covers].reverse().map((cover) => <button className={`moment-card moment-day-tile${cover.imageCount > 1 ? ' has-more' : ''}`} type="button" key={cover.date} onClick={() => onOpenDay(cover.date)} aria-label={`${formatLocalDate(cover.date)}, ${cover.imageCount} khoảnh khắc`}>
        <PrivateImage path={cover.image.thumbnailUrl} alt="" onUnauthorized={onUnauthorized} showRetry={false} />
        <span className="moment-tile-date"><strong>{parseLocalDate(cover.date)?.getDate()}</strong>{formatLocalDate(cover.date, { weekday: 'short' })}</span>
        {cover.imageCount > 1 && <span className="moment-tile-count">{cover.imageCount}</span>}
      </button>)}</div>
    </>}
  </section>
}
