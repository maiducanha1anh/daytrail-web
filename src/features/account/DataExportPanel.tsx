import { useState } from 'react'
import { ApiError, dayTrailApi } from '../../api'
import { isNativeApp } from '../../native/platform'

export function DataExportPanel({ blocked, onUnauthorized }: { blocked: boolean; onUnauthorized: () => void }) {
  const [preparing, setPreparing] = useState(false)
  const [started, setStarted] = useState(false)
  const [error, setError] = useState<string>()

  async function download() {
    setPreparing(true)
    setStarted(false)
    setError(undefined)
    try {
      // The app hands this address to the phone's browser, which saves the file in Downloads.
      window.location.assign(await dayTrailApi.createExportLink())
      setStarted(true)
    } catch (caught: unknown) {
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized()
      else if (caught instanceof ApiError && caught.kind === 'network') setError('Không thể kết nối máy chủ. Vui lòng thử lại.')
      else setError(caught instanceof Error ? caught.message : 'Chưa thể tải dữ liệu. Vui lòng thử lại.')
    } finally {
      setPreparing(false)
    }
  }

  return <section className="profile-account data-export-panel" aria-labelledby="data-export-title">
    <div className="profile-account-heading"><div><p className="eyebrow">Bản sao của riêng bạn</p><h2 id="data-export-title">Dữ liệu của tôi</h2></div></div>
    <p>Tải toàn bộ nhật ký, công việc, Hành trình và ảnh về trong một file .zip. Sau khi giải nén, mở <strong>mo-file-nay.html</strong> để đọc lại mà không cần mạng.</p>
    <p className="profile-account-warning">Ai có file này đều đọc được nhật ký và xem được ảnh của bạn. Hãy cất ở nơi riêng tư.</p>
    {started && <p className="form-message success" role="status">{isNativeApp ? 'Trình duyệt sẽ mở ra để tải file. Nếu được hỏi nơi lưu, bạn bấm Tải xuống (Download). Khi xong, file nằm trong thư mục Tải xuống của điện thoại.' : 'Trình duyệt đang tải file về máy.'}</p>}
    {error && <p className="form-message error" role="alert">{error}</p>}
    {blocked && <p className="profile-account-warning">Hãy lưu hoặc bỏ thay đổi hồ sơ/ảnh trước khi tải dữ liệu.</p>}
    <button className="secondary-button" type="button" disabled={preparing || blocked} onClick={() => void download()}>{preparing ? 'Đang chuẩn bị…' : 'Tải dữ liệu của tôi'}</button>
  </section>
}
