import { confirmAction } from '../../confirm'
import { ClipIcon } from '../media/MediaView'
import { discardMoment, retryMoment, type WaitingMoment } from './outbox'

/** A saved moment on its way to the server. When the server refused it, tapping says why. */
export function WaitingTile({ className = '', moment }: { className?: string; moment: WaitingMoment }) {
  const label = moment.failure ? 'Chưa tải được' : moment.savedId ? undefined : 'Đang tải lên'
  async function resolve() {
    if (await confirmAction(`${moment.failure} Bạn muốn thử tải lại hay bỏ ảnh này?`, 'Bỏ ảnh', 'Thử lại')) void discardMoment(moment.id)
    else retryMoment(moment.id)
  }
  return <button className={`waiting-tile ${className}${moment.failure ? ' is-failed' : ''}`} type="button" disabled={!moment.failure} onClick={() => void resolve()} aria-label={`${label ?? 'Đã lưu'}${moment.caption ? `: ${moment.caption}` : ''}`}>
    <img src={moment.url} alt="" decoding="async" />
    {moment.clip && <ClipIcon />}
    {label && <span className="waiting-label">{label}</span>}
  </button>
}
