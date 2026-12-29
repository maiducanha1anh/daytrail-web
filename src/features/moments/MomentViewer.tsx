import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../api'
import { confirmAction } from '../../confirm'
import { mediaApi } from '../media/api'
import { PrivateImage } from '../media/PrivateImage'
import type { MediaAsset } from '../media/types'
import { DialogFrame } from '../tasks/DialogFrame'
import { formatLocalDate } from '../tasks/date'
import { momentApi, momentErrorMessage } from './api'
import { momentTime } from './time'

/** Shows one photo of a day. Render it with the image id as key, so each photo starts with its own caption. */
export function MomentViewer({ date, image, images, isCover, onChanged, onClose, onCoverChosen, onDeleted, onSelect, onUnauthorized }: {
  date: string
  image: MediaAsset
  images: MediaAsset[]
  isCover: boolean
  onChanged: (image: MediaAsset) => void
  onClose: () => void
  onCoverChosen: (id: string) => void
  onDeleted: (id: string) => void
  onSelect: (image: MediaAsset) => void
  onUnauthorized: () => void
}) {
  const [caption, setCaption] = useState(image.caption)
  const [busy, setBusy] = useState<'choosing' | 'saving' | 'deleting'>()
  const [error, setError] = useState('')
  const dirty = caption !== image.caption
  const owner = { type: 'moment', date } as const

  async function run(kind: 'choosing' | 'saving' | 'deleting', action: () => Promise<void>, fallback: string) {
    if (busy) return
    setBusy(kind)
    setError('')
    try {
      await action()
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError(momentErrorMessage(caught, fallback))
    } finally {
      setBusy(undefined)
    }
  }

  const save = () => run('saving', async () => onChanged((await mediaApi.updateCaption(owner, image, caption)).image), 'Chưa thể lưu chú thích. Hãy thử lại.')
  const chooseCover = () => run('choosing', async () => {
    await momentApi.chooseCover(date, image.id)
    onCoverChosen(image.id)
  }, 'Chưa thể đổi ảnh đại diện. Hãy thử lại.')
  const remove = async () => {
    if (!await confirmAction('Xóa khoảnh khắc này? Thao tác này không thể hoàn tác.', 'Xóa')) return
    void run('deleting', async () => {
      await mediaApi.delete(owner, image)
      onDeleted(image.id)
    }, 'Chưa thể xóa khoảnh khắc. Hãy thử lại.')
  }

  async function leave(next: () => void) {
    if (busy || (dirty && !await confirmAction('Bỏ phần chú thích chưa lưu?', 'Bỏ chú thích'))) return
    next()
  }

  const index = images.findIndex((item) => item.id === image.id)
  function move(offset: -1 | 1) {
    const next = images[index + offset]
    if (next) void leave(() => onSelect(next))
  }

  const moveRef = useRef(move)
  useEffect(() => { moveRef.current = move })
  useEffect(() => {
    const handleArrow = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLTextAreaElement || document.querySelector('.confirm-panel')) return
      if (event.key === 'ArrowLeft') moveRef.current(-1)
      if (event.key === 'ArrowRight') moveRef.current(1)
    }
    document.addEventListener('keydown', handleArrow)
    return () => document.removeEventListener('keydown', handleArrow)
  }, [])

  const swipeStart = useRef<{ x: number; y: number } | undefined>(undefined)
  function endSwipe(touch: { clientX: number; clientY: number } | undefined) {
    const start = swipeStart.current
    swipeStart.current = undefined
    if (!start || !touch) return
    const x = touch.clientX - start.x
    if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(touch.clientY - start.y) * 1.5) move(x > 0 ? -1 : 1)
  }

  const time = momentTime(image.createdAt, date)
  return <DialogFrame labelledBy="moment-viewer-title" onClose={() => void leave(onClose)} wide>
    <div className="dialog-heading"><h2 id="moment-viewer-title">{time ? `Khoảnh khắc lúc ${time}` : 'Khoảnh khắc'}</h2><p>{formatLocalDate(date)}{images.length > 1 && ` · Ảnh ${index + 1}/${images.length}`}</p></div>
    <div className="moment-stage" onTouchStart={(event) => { swipeStart.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : undefined }} onTouchEnd={(event) => endSwipe(event.changedTouches[0])}>
      <PrivateImage className="media-full-image" path={image.fullUrl} alt={image.caption || 'Khoảnh khắc'} onUnauthorized={onUnauthorized} />
      {index > 0 && <button className="moment-step previous" type="button" disabled={Boolean(busy)} onClick={() => move(-1)} aria-label="Ảnh trước">‹</button>}
      {index < images.length - 1 && <button className="moment-step next" type="button" disabled={Boolean(busy)} onClick={() => move(1)} aria-label="Ảnh sau">›</button>}
    </div>
    {isCover ? <p className="cover-note">Ảnh đại diện của ngày này trong lịch</p> : <button className="secondary-button cover-button" type="button" disabled={Boolean(busy)} onClick={() => void chooseCover()}>{busy === 'choosing' ? 'Đang đổi…' : 'Đặt làm ảnh đại diện của ngày'}</button>}
    <label className="field media-caption"><span>Chú thích</span><textarea rows={2} maxLength={500} value={caption} disabled={Boolean(busy)} onChange={(event) => setCaption(event.target.value)} /></label>
    {error && <p className="form-message error" role="alert">{error}</p>}
    <div className="dialog-actions media-viewer-actions">
      <button className="danger-button" type="button" disabled={Boolean(busy)} onClick={() => void remove()}>{busy === 'deleting' ? 'Đang xóa…' : 'Xóa'}</button>
      <button className="primary-button" type="button" disabled={!dirty || Boolean(busy)} onClick={() => void save()}>{busy === 'saving' ? 'Đang lưu…' : 'Lưu chú thích'}</button>
    </div>
  </DialogFrame>
}
