import { Suspense, useEffect, useState } from 'react'
import { MomentComposer } from '../../screens'
import { morph, openPhoto, photoTile } from '../../motion'
import { ApiError } from '../../api'
import { useAutoRetry } from '../../useAutoRetry'
import { validationMessage } from '../media/files'
import { ClipBadge } from '../media/MediaView'
import { PrivateImage } from '../media/PrivateImage'
import { todayKey } from '../tasks/date'
import { momentApi, momentErrorMessage, type MomentDay } from './api'
import { MomentViewer } from './MomentViewer'
import { useWaiting } from './useWaiting'
import { WaitingTile } from './WaitingTile'

/** The photos of the day selected in the calendar, where the day's representative photo is chosen. */
export function DayPhotos({ date, onChanged, onUnauthorized, revision }: {
  date: string
  onChanged: () => void
  onUnauthorized: () => void
  revision: string
}) {
  const [day, setDay] = useState<MomentDay | undefined>(() => momentApi.keptDay(date))
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const [viewingId, setViewingId] = useState<string>()
  const [newFile, setNewFile] = useState<File>()

  useEffect(() => {
    const controller = new AbortController()
    momentApi.day(date, controller.signal).then((result) => {
      if (controller.signal.aborted) return
      setDay(result)
      setError('')
    }).catch((caught: unknown) => {
      if (controller.signal.aborted) return
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError(momentErrorMessage(caught, 'Chưa thể tải ảnh trong ngày. Hãy thử lại.'))
    })
    return () => controller.abort()
  }, [date, onUnauthorized, reload, revision])

  useAutoRetry(error !== '', () => setReload((value) => value + 1))

  function closePhoto(id: string) {
    const close = () => setViewingId(undefined)
    if (photoTile(id)) morph(openPhoto(), close, () => photoTile(id))
    else close()
  }

  function choose(file: File | undefined) {
    if (!file) return
    const problem = validationMessage(file)
    setError(problem ?? '')
    if (!problem) setNewFile(file)
  }

  const waiting = useWaiting(day ? [day] : []).filter((moment) => moment.date === date)
  const viewing = day?.images.find((image) => image.id === viewingId)
  return <div className="day-photos">
    <div className="day-photos-heading"><h3>Ảnh trong ngày</h3>
      {date <= todayKey() && <label className="text-button media-picker"><span>+ Thêm ảnh</span><input type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={(event) => { choose(event.target.files?.[0]); event.target.value = '' }} /></label>}
    </div>
    {error && <div className="load-error compact-error" role="alert"><p>{error}</p>{!day && <button className="secondary-button" type="button" onClick={() => setReload((value) => value + 1)}>Thử lại</button>}</div>}
    {!day && !error && waiting.length === 0 && <p className="media-empty" role="status">Đang tải ảnh…</p>}
    {day?.images.length === 0 && waiting.length === 0 && <p className="media-empty">Chưa có ảnh nào.</p>}
    {((day && day.images.length > 0) || waiting.length > 0) && <>
      <div className="day-photo-strip">{day?.images.map((image) => <button type="button" key={image.id} data-photo={image.id} className={image.id === day.coverImageId ? 'is-cover' : ''} onClick={(event) => morph(event.currentTarget, () => setViewingId(image.id), openPhoto)} aria-label={`Xem ảnh${image.caption ? `: ${image.caption}` : ''}${image.id === day.coverImageId ? ' (ảnh đại diện)' : ''}`}>
        <PrivateImage path={image.thumbnailUrl} alt={image.caption || 'Ảnh trong ngày'} onUnauthorized={onUnauthorized} showRetry={false} />
        <ClipBadge image={image} />
        {image.id === day.coverImageId && <span className="day-photo-cover">Đại diện</span>}
      </button>)}{waiting.map((moment) => <WaitingTile key={moment.id} moment={moment} />)}</div>
      {day && day.images.length > 1 && <p className="field-help">Mở một ảnh để chọn làm ảnh đại diện của ngày.</p>}
    </>}
    {viewing && <MomentViewer key={viewing.id} date={date} image={viewing} images={day?.images ?? []} onSelect={(image) => setViewingId(image.id)} isCover={viewing.id === day?.coverImageId} onClose={() => closePhoto(viewing.id)} onUnauthorized={onUnauthorized}
      onChanged={(image) => setDay((current) => current && { ...current, images: current.images.map((item) => item.id === image.id ? image : item) })}
      onCoverChosen={(coverImageId) => { setDay((current) => current && { ...current, coverImageId }); onChanged() }}
      onDeleted={() => { setViewingId(undefined); onChanged() }} />}
    {newFile && <Suspense fallback={null}><MomentComposer date={date} file={newFile} onClose={() => setNewFile(undefined)} onSaved={(sent) => { setNewFile(undefined); if (sent) onChanged() }} onUnauthorized={onUnauthorized} /></Suspense>}
  </div>
}
