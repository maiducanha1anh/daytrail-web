import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../api'
import { confirmAction } from '../../confirm'
import { mediaApi } from '../media/api'
import { ClipPlayer } from '../media/MediaView'
import { DialogFrame } from '../tasks/DialogFrame'
import { formatLocalDate, todayKey } from '../tasks/date'
import { momentErrorMessage } from './api'

/** Shows a new photo with an optional caption before it is saved to a day, today unless given. */
export function MomentComposer({ clip, date: givenDate, file, onClose, onRetake, onSaved, onUnauthorized }: {
  /** A short clip; `file` is then its first frame. */
  clip?: File
  date?: string
  file: File
  onClose: () => void
  onRetake?: () => void
  onSaved: () => void
  onUnauthorized: () => void
}) {
  // The day is fixed when the photo is taken, even if it is saved just after midnight.
  const [date] = useState(() => givenDate ?? todayKey())
  const [caption, setCaption] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [previewUrl, setPreviewUrl] = useState<string>()
  // The same id is reused on retry so a photo is never saved twice; a new caption needs a new id.
  const uploadRef = useRef<{ caption: string; id: string } | undefined>(undefined)

  useEffect(() => {
    const url = URL.createObjectURL(clip ?? file)
    const timer = window.setTimeout(() => setPreviewUrl(url), 0)
    return () => {
      window.clearTimeout(timer)
      URL.revokeObjectURL(url)
    }
  }, [clip, file])

  async function save() {
    if (saving) return
    setSaving(true)
    setError('')
    if (uploadRef.current?.caption !== caption) uploadRef.current = { caption, id: crypto.randomUUID() }
    try {
      await mediaApi.upload({ type: 'moment', date }, file, uploadRef.current.id, caption, undefined, clip)
      onSaved()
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

  return <DialogFrame labelledBy="moment-composer-title" onClose={() => void close()}>
    <div className="dialog-heading"><h2 id="moment-composer-title">Khoảnh khắc mới</h2><p>{formatLocalDate(date)}</p></div>
    {previewUrl && (clip ? <ClipPlayer src={previewUrl} label="Video vừa quay" /> : <img className="moment-preview" src={previewUrl} alt="Ảnh vừa chọn" />)}
    <label className="field media-caption"><span>Chú thích (không bắt buộc)</span>
      <textarea rows={2} maxLength={500} value={caption} disabled={saving} placeholder="Đang ở đâu, làm gì, với ai…" onChange={(event) => setCaption(event.target.value)} />
    </label>
    {error && <p className="form-message error" role="alert">{error}</p>}
    <div className="dialog-actions moment-actions">
      {onRetake && <button className="secondary-button" type="button" disabled={saving} onClick={onRetake}>{clip ? 'Quay lại' : 'Chụp lại'}</button>}
      <button className="primary-button" type="button" disabled={saving} onClick={() => void save()}>{saving ? 'Đang lưu…' : 'Lưu khoảnh khắc'}</button>
    </div>
  </DialogFrame>
}
