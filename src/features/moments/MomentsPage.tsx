import { useCallback, useEffect, useRef, useState } from 'react'
import { morph, openPhoto, photoTile } from '../../motion'
import { ApiError } from '../../api'
import { useAutoRetry } from '../../useAutoRetry'
import { validationMessage } from '../media/files'
import { mediaCount } from '../media/count'
import { ClipBadge } from '../media/MediaView'
import { PrivateImage } from '../media/PrivateImage'
import type { MediaAsset } from '../media/types'
import { formatLocalDate, todayKey } from '../tasks/date'
import { momentApi, momentErrorMessage, type MomentDay } from './api'
import { momentTime } from './time'
import { MomentViewer } from './MomentViewer'
import { MonthMoments } from './MonthMoments'
import { useWaiting } from './useWaiting'
import { WaitingTile } from './WaitingTile'

// Two rows on a phone, one on a computer. The rest of a busy day opens on request.
const SHOWN_PER_DAY = 6

export function MomentsPage({ onPhotoChosen, onUnauthorized, revision }: {
  onPhotoChosen: (file: File) => void
  onUnauthorized: () => void
  revision: number
}) {
  const [days, setDays] = useState<MomentDay[] | undefined>(() => momentApi.keptList()?.days)
  const [nextBefore, setNextBefore] = useState<string | null>(() => momentApi.keptList()?.nextBefore ?? null)
  const [view, setView] = useState<'days' | 'month'>('days')
  const [openDates, setOpenDates] = useState<string[]>([])
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [moreFailed, setMoreFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const [viewing, setViewing] = useState<{ day: MomentDay; image: MediaAsset }>()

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
    setMoreFailed(false)
    try {
      const result = await momentApi.list(nextBefore)
      setDays((current) => [...current ?? [], ...result.days.filter((day) => !current?.some((item) => item.date === day.date))])
      setNextBefore(result.nextBefore)
      setError('')
    } catch (caught: unknown) {
      setMoreFailed(true)
      handleError(caught)
    } finally {
      setLoadingMore(false)
    }
  }

  // Reading the first days again would drop the older ones, so after a failed step only that step is repeated.
  useAutoRetry(error !== '', () => {
    if (moreFailed) void loadMore()
    else setReload((value) => value + 1)
  })

  // Older days follow by themselves while scrolling; after a problem the button is there to try again.
  const moreRef = useRef<HTMLButtonElement>(null)
  const loadMoreRef = useRef(loadMore)
  useEffect(() => { loadMoreRef.current = loadMore })
  useEffect(() => {
    const button = moreRef.current
    if (!button || error) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadMoreRef.current()
    }, { rootMargin: '600px' })
    observer.observe(button)
    return () => observer.disconnect()
  }, [error, nextBefore, view])

  async function openDay(date: string) {
    const show = (day: MomentDay) => {
      const image = day.images.find((item) => item.id === day.coverImageId) ?? day.images[0]
      if (image) setViewing({ day, image })
    }
    const known = days?.find((day) => day.date === date) ?? momentApi.keptDay(date)
    if (known) return show(known)
    try {
      show(await momentApi.day(date))
      setError('')
    } catch (caught: unknown) {
      handleError(caught)
    }
  }

  function closePhoto(id: string) {
    const close = () => setViewing(undefined)
    if (photoTile(id)) morph(openPhoto(), close, () => photoTile(id))
    else close()
  }

  function choose(file: File | undefined) {
    if (!file) return
    const problem = validationMessage(file)
    setError(problem ?? '')
    if (!problem) onPhotoChosen(file)
  }

  function replaceImage(image: MediaAsset) {
    const update = (day: MomentDay) => ({ ...day, images: day.images.map((item) => item.id === image.id ? image : item) })
    setDays((current) => current?.map(update))
    setViewing((current) => current && { day: update(current.day), image })
  }

  function changeCover(coverImageId: string) {
    const update = (day: MomentDay) => day.images.some((image) => image.id === coverImageId) ? { ...day, coverImageId } : day
    setDays((current) => current?.map(update))
    setViewing((current) => current && { ...current, day: update(current.day) })
    setReload((value) => value + 1)
  }

  function removeImage(id: string) {
    setViewing(undefined)
    // The server picks the next representative photo when the current one is deleted.
    setReload((value) => value + 1)
    setDays((current) => current?.map((day) => ({ ...day, images: day.images.filter((item) => item.id !== id) })).filter((day) => day.images.length > 0))
  }

  const waiting = useWaiting(days ?? [])
  const shownDays = days && [
    ...days,
    ...[...new Set(waiting.map((moment) => moment.date))].filter((date) => !days.some((day) => day.date === date)).map<MomentDay>((date) => ({ coverImageId: null, date, images: [] })),
  ].sort((left, right) => right.date.localeCompare(left.date))
  const today = todayKey()
  return <div className="moments-page page-stack">
    <header className="page-heading"><div><h1>Khoảnh khắc</h1><p>Những gì bạn trải qua mỗi ngày.</p></div>
      <label className="secondary-button media-picker"><span>+ Thêm ảnh</span><input type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={(event) => { choose(event.target.files?.[0]); event.target.value = '' }} /></label>
    </header>
    {error && <div className="load-error" role="alert"><p>{error}</p>{!days && <button className="secondary-button" type="button" onClick={() => setReload((value) => value + 1)}>Thử lại</button>}</div>}
    {view === 'days' && !days && !error && <div className="loading-block" aria-live="polite" aria-busy="true"><span className="spinner" aria-hidden="true" /><span>Đang tải khoảnh khắc…</span></div>}
    {view === 'days' && shownDays?.length === 0 && <div className="content-card empty-state"><h3>Chưa có khoảnh khắc nào</h3><p>Chụp hoặc thêm một tấm ảnh về điều bạn đang trải qua. Ảnh cũng xuất hiện trong Hành trình.</p></div>}
    <div className="calendar-view-switch moment-view-switch" role="group" aria-label="Cách xem">
      <button type="button" className={view === 'days' ? 'active' : ''} aria-pressed={view === 'days'} onClick={() => setView('days')}>Từng ngày</button>
      <button type="button" className={view === 'month' ? 'active' : ''} aria-pressed={view === 'month'} onClick={() => setView('month')}>Cả tháng</button>
    </div>
    {view === 'month' && <MonthMoments onOpenDay={(date) => void openDay(date)} onUnauthorized={onUnauthorized} revision={`${revision}:${reload}`} />}
    {view === 'days' && shownDays?.map((day) => {
      const open = openDates.includes(day.date)
      const shown = open ? day.images : day.images.slice(0, SHOWN_PER_DAY)
      const hidden = day.images.length - shown.length
      return <section className="moment-day" key={day.date} aria-labelledby={`moment-${day.date}`}>
      <div className="section-heading"><h2 id={`moment-${day.date}`}>{day.date === today ? 'Hôm nay' : formatLocalDate(day.date)}</h2>{day.images.length > 0 && <span className="count-badge">{mediaCount(day.images)}</span>}</div>
      <div className="moment-grid">{shown.map((image, index) => hidden > 0 && index === shown.length - 1 ? <button className="moment-card moment-rest" type="button" key={image.id} onClick={() => setOpenDates((current) => [...current, day.date])} aria-label={`Xem thêm ${hidden + 1} khoảnh khắc`}>
        <PrivateImage path={image.thumbnailUrl} alt="" onUnauthorized={onUnauthorized} showRetry={false} />
        <span>+{hidden + 1}</span>
      </button> : <button className="moment-card" type="button" key={image.id} data-photo={image.id} onClick={(event) => morph(event.currentTarget, () => setViewing({ day, image }), openPhoto)} aria-label={`Xem khoảnh khắc ${momentTime(image.createdAt, day.date) ?? ''}${image.caption ? `: ${image.caption}` : ''}`}>
        <PrivateImage path={image.thumbnailUrl} alt={image.caption || 'Khoảnh khắc'} onUnauthorized={onUnauthorized} showRetry={false} />
        <ClipBadge image={image} />
        {momentTime(image.createdAt, day.date) && <span className="moment-time">{momentTime(image.createdAt, day.date)}</span>}
        {image.caption && <span className="moment-caption">{image.caption}</span>}
      </button>)}{waiting.filter((moment) => moment.date === day.date).map((moment) => <WaitingTile key={moment.id} className="moment-card" moment={moment} />)}</div>
      {open && day.images.length > SHOWN_PER_DAY && <button className="text-button moment-less" type="button" onClick={() => setOpenDates((current) => current.filter((date) => date !== day.date))}>Thu gọn</button>}
    </section>
    })}
    {view === 'days' && nextBefore && <button ref={moreRef} className="secondary-button moment-more" type="button" disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? 'Đang tải…' : 'Xem ngày cũ hơn'}</button>}
    {viewing && <MomentViewer key={viewing.image.id} date={viewing.day.date} image={viewing.image} images={viewing.day.images} onSelect={(image) => setViewing({ day: viewing.day, image })} isCover={viewing.day.coverImageId === viewing.image.id} onCoverChosen={changeCover} onChanged={replaceImage} onClose={() => closePhoto(viewing.image.id)} onDeleted={removeImage} onUnauthorized={onUnauthorized} />}
  </div>
}
