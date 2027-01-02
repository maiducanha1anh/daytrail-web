import { use, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError } from '../../api'
import { confirmAction } from '../../confirm'
import { flyTo, haptic } from '../../effects'
import { JournalOwnerContext } from '../journals/offline'
import { mediaApi } from '../media/api'
import { ClipPlayer } from '../media/MediaView'
import { photoToSend, shrinkPhoto } from '../media/shrink'
import { StickerPicker } from '../stickers/StickerPicker'
import type { Sticker } from '../stickers/stickers'
import { DialogFrame } from '../tasks/DialogFrame'
import { showDarkScreen } from '../../theme'
import { formatLocalDate, todayKey, toLocalDateKey } from '../tasks/date'
import { momentErrorMessage } from './api'
import { keepMoment } from './outbox'
import { paintPhoto, type PhotoTag, type PlacedSticker } from './paint'
import { PhotoEditor } from './PhotoEditor'
import { tagChoices } from './tags'

const MOST_STICKERS = 20

/** Decorates a new photo before it is saved to a day, today unless given. */
export function MomentComposer({ clip, date: givenDate, file, onClose, onRetake, onSaved, onUnauthorized }: {
  /** A short clip; `file` is then its first frame. */
  clip?: File
  date?: string
  file: File
  onClose: () => void
  onRetake?: () => void
  /** The moment is safe: already on the server, or kept here and being sent. */
  onSaved: (sent: boolean) => void
  onUnauthorized: () => void
}) {
  // The day is fixed when the photo is taken, even if it is saved just after midnight.
  const owner = use(JournalOwnerContext)
  const [date] = useState(() => givenDate ?? todayKey())
  const [caption, setCaption] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [previewUrl, setPreviewUrl] = useState<string>()
  // The same id is reused on retry so a photo is never saved twice; a new caption needs a new id.
  const uploadRef = useRef<{ id: string; look: string; photo: File } | undefined>(undefined)
  const [stickers, setStickers] = useState<PlacedSticker[]>([])
  const [picking, setPicking] = useState(false)
  const [tag, setTag] = useState(0)
  const [stars, setStars] = useState(0)
  const [place, setPlace] = useState('')
  const [ratio, setRatio] = useState(1)
  const stageRef = useRef<HTMLDivElement>(null)
  const photoRef = useRef<HTMLImageElement>(null)
  const nextKeyRef = useRef(1)
  const tags = useMemo(() => {
    const takenAt = new Date(file.lastModified)
    return tagChoices(date, toLocalDateKey(takenAt) === date ? takenAt : undefined)
  }, [date, file])

  useEffect(() => {
    const url = URL.createObjectURL(clip ?? file)
    const timer = window.setTimeout(() => setPreviewUrl(url), 0)
    return () => {
      window.clearTimeout(timer)
      URL.revokeObjectURL(url)
    }
  }, [clip, file])

  // Prepared while the person looks at the photo, so saving does not wait for it.
  useEffect(() => void shrinkPhoto(file), [file])

  useEffect(showDarkScreen, [])

  function chosenTag(): PhotoTag | undefined {
    const { ink, kind, paper, text } = tags[tag]
    const line = kind === 'stars' ? '★'.repeat(stars) : kind === 'place' && place.trim() ? `📍 ${place.trim()}` : text
    return line ? { ink, paper, text: line } : undefined
  }

  function addSticker(sticker: Sticker) {
    setPicking(false)
    const key = nextKeyRef.current++
    // Each new one lands a little further, so none hides the one before.
    const step = (key - 1) % 5
    setStickers((current) => [...current, { angle: [-8, 6, -4, 9, 0][step], key, name: sticker.name, size: sticker.ratio > 1 ? .17 : .26, x: .5 + [0, -.2, .2, -.14, .16][step], y: .42 + [0, -.14, .1, .16, -.18][step] }])
  }

  async function save() {
    if (saving) return
    setSaving(true)
    setError('')
    const line = clip ? undefined : chosenTag()
    const look = JSON.stringify([caption, line, stickers])
    try {
      if (uploadRef.current?.look !== look) {
        const photo = line || stickers.length > 0 ? await paintPhoto(file, stageRef.current?.clientWidth ?? 360, stickers, line) : file
        uploadRef.current = { id: crypto.randomUUID(), look, photo }
      }
      const { id, photo } = uploadRef.current
      const kept = await keepMoment({ caption, clip, date, file: photo, id, owner }).then(() => true, (caught: unknown) => {
        if (caught instanceof ApiError) throw caught
        return false
      })
      // A phone without room to keep it: wait here until the server has it.
      if (!kept) await mediaApi.upload({ type: 'moment', date }, (await photoToSend(photo)).file, id, caption, undefined, clip)
      haptic('done')
      flyTo(photoRef.current, [`[data-day="${date}"]`, '.tabs [data-section="Khoảnh khắc"]'], photo)
      onSaved(!kept)
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else setError(momentErrorMessage(caught, 'Chưa thể lưu khoảnh khắc. Hãy thử lại.'))
      setSaving(false)
    }
  }

  async function close() {
    if (saving || !await confirmAction(clip ? 'Bỏ video này? Video chưa được lưu.' : 'Bỏ ảnh này? Ảnh chưa được lưu.', clip ? 'Bỏ video' : 'Bỏ ảnh')) return
    onClose()
  }

  return <DialogFrame className="moment-editor" pullToClose={false} labelledBy="moment-composer-title" onClose={() => void close()}>
    <div className="dialog-heading"><h2 id="moment-composer-title">Khoảnh khắc mới</h2><p>{formatLocalDate(date)}</p></div>
    <div className="moment-editor-stage">
      {previewUrl && !clip && <PhotoEditor {...{ caption, photoRef, place, ratio, stageRef, stars, stickers, tag, tags }} url={previewUrl} disabled={saving} onCaption={setCaption} onPlace={setPlace} onRatio={setRatio} onStars={setStars} onStickers={setStickers} onTag={setTag} />}
      {previewUrl && clip && <>
        <ClipPlayer src={previewUrl} label="Video vừa quay" />
        <textarea className="photo-tag clip-caption" aria-label="Chú thích" placeholder="Thêm lời nhắn" rows={2} maxLength={500} value={caption} disabled={saving} onChange={(event) => setCaption(event.target.value)} />
      </>}
    </div>
    {error && <p className="form-message error" role="alert">{error}</p>}
    <div className="moment-editor-actions">
      <button type="button" disabled={saving} onClick={() => onRetake ? onRetake() : void close()}><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d={onRetake ? 'M4 11a8 8 0 0 1 14-4.5L20 9M20 4v5h-5M20 13a8 8 0 0 1-14 4.5L4 15M4 20v-5h5' : 'M6 6l12 12M18 6 6 18'} /></svg></span>{onRetake ? clip ? 'Quay lại' : 'Chụp lại' : 'Bỏ ảnh'}</button>
      <button className="moment-save" type="button" disabled={saving} aria-busy={saving} aria-label="Lưu khoảnh khắc" onClick={() => void save()}><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>{saving ? 'Đang lưu…' : 'Lưu'}</button>
      {!clip && <button type="button" disabled={saving || stickers.length >= MOST_STICKERS} onClick={() => setPicking(true)}><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M20 12.5V8a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v8a4 4 0 0 0 4 4h4.5zM20 12.5h-3.5a4 4 0 0 0-4 4V20M9 9.5v.01M14.5 9.5v.01M8.5 12.7q1.5 1.3 3.2 1" /></svg></span>Nhãn dán</button>}
    </div>
    {picking && <StickerPicker onChoose={addSticker} onClose={() => setPicking(false)} />}
  </DialogFrame>
}
