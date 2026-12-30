import { useCallback, useEffect, useState } from 'react'
import { ApiError } from '../../api'
import { validationMessage } from '../media/files'
import { mediaCount } from '../media/count'
import { ClipBadge } from '../media/MediaView'
import { PrivateImage } from '../media/PrivateImage'
import type { MediaAsset } from '../media/types'
import { formatLocalDate, todayKey } from '../tasks/date'
import { momentApi, momentErrorMessage, type MomentDay } from './api'
import { momentTime } from './time'
import { MomentViewer } from './MomentViewer'

export function MomentsPage({ onPhotoChosen, onUnauthorized, revision }: {
  onPhotoChosen: (file: File) => void
  onUnauthorized: () => void
  revision: number
}) {
  const [days, setDays] = useState<MomentDay[]>()
  const [nextBefore, setNextBefore] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [viewing, setViewing] = useState<{ date: string; image: MediaAsset }>()

  const handleError = useCallback((caught: unknown) => {
    if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
    else setError(momentErrorMessage(caught, 'Chưa thể tải khoảnh khắc. Hãy thử lại.'))
  }, [onUnauthorized])

  useEffect(() => {
    const controller = new AbortController()
    momentApi.list(undefined, controller.signal).then((result) => {
      if (controller.signal.aborted) return
      setDays(result.days)
      setNextBefore(result.nextBefore)
      setError('')
    }).catch((caught: unknown) => {
      if (!controller.signal.aborted) handleError(caught)
    })
    return () => controller.abort()
  }, [handleError, reload, revision])

  async function loadMore() {
    if (!nextBefore || loadingMore) return
    setLoadingMore(true)
    try {
      const result = await momentApi.list(nextBefore)
      setDays((current) => [...current ?? [], ...result.days.filter((day) => !current?.some((item) => item.date === day.date))])
      setNextBefore(result.nextBefore)
      setError('')
    } catch (caught: unknown) {
      handleError(caught)
    } finally {
      setLoadingMore(false)
    }
  }

  function choose(file: File | undefined) {
    if (!file) return
    const problem = validationMessage(file)
    setError(problem ?? '')
    if (!problem) onPhotoChosen(file)
  }

  function replaceImage(image: MediaAsset) {
    setDays((current) => current?.map((day) => ({ ...day, images: day.images.map((item) => item.id === image.id ? image : item) })))
    setViewing((current) => current && { ...current, image })
  }

  function changeCover(coverImageId: string) {
    setDays((current) => current?.map((day) => day.images.some((image) => image.id === coverImageId) ? { ...day, coverImageId } : day))
  }

  function removeImage(id: string) {
    setViewing(undefined)
    // The server picks the next representative photo when the current one is deleted.
    if (days?.some((day) => day.coverImageId === id && day.images.length > 1)) setReload((value) => value + 1)
    setDays((current) => current?.map((day) => ({ ...day, images: day.images.filter((item) => item.id !== id) })).filter((day) => day.images.length > 0))
  }

  const today = todayKey()
  return <div className="moments-page page-stack">
    <header className="page-heading"><div><h1>Khoảnh khắc</h1><p>Những gì bạn trải qua mỗi ngày.</p></div>
      <label className="secondary-button media-picker"><span>+ Thêm ảnh</span><input type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={(event) => { choose(event.target.files?.[0]); event.target.value = '' }} /></label>
    </header>
    {error && <div className="load-error" role="alert"><p>{error}</p>{!days && <button className="secondary-button" type="button" onClick={() => setReload((value) => value + 1)}>Thử lại</button>}</div>}
    {!days && !error && <div className="loading-block" aria-live="polite" aria-busy="true"><span className="spinner" aria-hidden="true" /><span>Đang tải khoảnh khắc…</span></div>}
    {days?.length === 0 && <div className="content-card empty-state"><h3>Chưa có khoảnh khắc nào</h3><p>Chụp hoặc thêm một tấm ảnh về điều bạn đang trải qua. Ảnh cũng xuất hiện trong Hành trình.</p></div>}
    {days?.map((day) => <section className="content-card moment-day" key={day.date} aria-labelledby={`moment-${day.date}`}>
      <div className="section-heading"><h2 id={`moment-${day.date}`}>{day.date === today ? 'Hôm nay' : formatLocalDate(day.date)}</h2><span className="count-badge">{mediaCount(day.images)}</span></div>
      <div className="moment-grid">{day.images.map((image) => <button className="moment-card" type="button" key={image.id} onClick={() => setViewing({ date: day.date, image })} aria-label={`Xem khoảnh khắc ${momentTime(image.createdAt, day.date) ?? ''}${image.caption ? `: ${image.caption}` : ''}`}>
        <PrivateImage path={image.thumbnailUrl} alt={image.caption || 'Khoảnh khắc'} onUnauthorized={onUnauthorized} showRetry={false} />
        <ClipBadge image={image} />
        {momentTime(image.createdAt, day.date) && <span className="moment-time">{momentTime(image.createdAt, day.date)}</span>}
        {image.caption && <span className="moment-caption">{image.caption}</span>}
      </button>)}</div>
    </section>)}
    {nextBefore && <button className="secondary-button moment-more" type="button" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? 'Đang tải…' : 'Xem ngày cũ hơn'}</button>}
    {viewing && <MomentViewer key={viewing.image.id} date={viewing.date} image={viewing.image} images={days?.find((day) => day.date === viewing.date)?.images ?? []} onSelect={(image) => setViewing({ date: viewing.date, image })} isCover={Boolean(days?.some((day) => day.coverImageId === viewing.image.id))} onCoverChosen={changeCover} onChanged={replaceImage} onClose={() => setViewing(undefined)} onDeleted={removeImage} onUnauthorized={onUnauthorized} />}
  </div>
}
