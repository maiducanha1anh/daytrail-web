import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import { ApiError } from '../../api'
import { confirmAction } from '../../confirm'
import { isNativeApp } from '../../native/platform'
import type { GuardRegistrar } from '../../navigation'
import { MoodPicker } from '../moods/MoodPicker'
import { JournalStickers } from '../stickers/JournalStickers'
import { MediaManager, type MediaManagerHandle } from '../media/MediaManager'
import { DialogFrame } from '../tasks/DialogFrame'
import { formatLocalDate } from '../tasks/date'
import { useResume } from '../../useResume'
import { journalApi } from './api'
import { dropWaiting, holdDate, isUnreachable, JournalOwnerContext, keepWaiting, recentJournal, rememberJournal, waitingJournal } from './offline'
import type { Journal } from './types'

const CONTENT_MAX_LENGTH = 20_000
const STALE_AFTER_MS = 5 * 60_000
const RETRY_MS = 20_000
// The app does not make someone wait for a sleeping server before they can write.
const START_WRITING_MS = 1_500
const CHANGED_ELSEWHERE = 'Nhật ký trên máy chủ đã thay đổi hoặc bị xóa ở nơi khác. Bản nháp của bạn chưa bị mất.'

type BusyState = 'saving' | 'deleting'
type ConflictState = {
  latest: Journal | null
  latestLoaded: boolean
  loadError?: string
  message: string
}

function journalErrorMessage(error: unknown, action: 'load' | 'save' | 'delete') {
  if (error instanceof ApiError) {
    if (error.status === 503) return 'DayTrail đang tạm gián đoạn. Bản nháp vẫn được giữ; hãy thử lại sau.'
    if (error.kind === 'network') return 'Không thể kết nối đến máy chủ. Bản nháp vẫn được giữ; hãy kiểm tra kết nối rồi thử lại.'
    if ((error.status ?? 0) >= 500) return 'Máy chủ đang gặp lỗi. Bản nháp vẫn được giữ; hãy thử lại sau.'
    return error.message
  }
  if (action === 'load') return 'Chưa thể tải nhật ký. Hãy thử lại.'
  return action === 'save' ? 'Chưa thể lưu nhật ký. Bản nháp vẫn được giữ.' : 'Chưa thể xóa nhật ký.'
}

export function JournalEditor({ date, onUnauthorized, registerNavigationGuard }: {
  date: string
  onUnauthorized: (message?: string) => void
  registerNavigationGuard: GuardRegistrar
}) {
  const owner = useContext(JournalOwnerContext)
  const [journal, setJournal] = useState<Journal | null | undefined>(undefined)
  const [draft, setDraft] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<BusyState>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  // The server could not be reached, so its version of this day may be unknown.
  const [offline, setOffline] = useState(false)
  const [preview] = useState(() => waitingJournal(owner, date)?.content ?? journalApi.kept(date)?.content ?? recentJournal(owner, date)?.content)
  // Text kept on this device until it reaches the server.
  const [waiting, setWaiting] = useState<string>()
  const [conflict, setConflict] = useState<ConflictState>()
  const [conflictLoading, setConflictLoading] = useState(false)
  const [pendingAction, setPendingAction] = useState<(() => void) | undefined>()
  const [mediaCount, setMediaCount] = useState(0)
  const [mediaBusy, setMediaBusy] = useState(false)
  const journalRef = useRef<Journal | null | undefined>(undefined)
  const draftRef = useRef('')
  const mediaRef = useRef<MediaManagerHandle>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const loadControllerRef = useRef<AbortController | undefined>(undefined)
  const mutationControllerRef = useRef<AbortController | undefined>(undefined)
  const conflictControllerRef = useRef<AbortController | undefined>(undefined)
  const requestIdRef = useRef(0)
  const idleRef = useRef(false)
  const reconnectRef = useRef<() => Promise<void>>(() => Promise.resolve())

  const dirty = journal !== undefined && draft !== (journal?.content ?? '')
  // Leaving is safe once the text is on the server or kept on this device.
  const unsaved = dirty && draft !== waiting
  useEffect(() => { draftRef.current = draft }, [draft])
  useEffect(() => holdDate(date), [date])

  const replaceJournal = useCallback((next: Journal | null) => {
    journalRef.current = next
    setJournal(next)
  }, [])

  const startConflict = useCallback((message: string) => {
    setConflict({ latest: journalRef.current ?? null, latestLoaded: false, message })
    setError('')
    setNotice('')
  }, [])

  const send = useCallback(async (text: string, version: number | null) => {
    mutationControllerRef.current?.abort()
    const controller = new AbortController()
    mutationControllerRef.current = controller
    setBusy('saving')
    setError('')
    setNotice('')
    // Kept first, so closing the app halfway loses nothing.
    const kept = keepWaiting(owner, date, { content: text, version })
    try {
      const result = await journalApi.save(date, text, version, controller.signal)
      dropWaiting(owner, date)
      if (!result.journal) throw new Error('Máy chủ không trả nhật ký sau khi lưu.')
      rememberJournal(owner, date, result.journal)
      if (controller.signal.aborted) return false
      replaceJournal(result.journal)
      setDraft(result.journal.content)
      setWaiting(undefined)
      setOffline(false)
      setNotice('Đã lưu nhật ký.')
      return true
    } catch (caught) {
      if (controller.signal.aborted) return false
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized('Phiên đăng nhập đã hết hạn. Nhật ký vẫn được giữ trên máy này và sẽ được gửi sau khi bạn đăng nhập lại.')
      } else if (caught instanceof ApiError && (caught.status === 409 || (caught.status === 404 && version !== null))) {
        startConflict(CHANGED_ELSEWHERE)
      } else if (kept && isUnreachable(caught)) {
        setWaiting(text)
        setNotice('Chưa kết nối được. Nhật ký đã được giữ trên máy này và sẽ tự gửi khi có mạng.')
        return true
      } else {
        dropWaiting(owner, date)
        setWaiting(undefined)
        setError(journalErrorMessage(caught, 'save'))
      }
      return false
    } finally {
      if (!controller.signal.aborted) setBusy(undefined)
    }
  }, [date, onUnauthorized, owner, replaceJournal, startConflict])

  /** Brings the text here together with what the server has, after the server answered. */
  const settle = useCallback((server: Journal | null, text: string, base: number | null, sendNow: boolean) => {
    rememberJournal(owner, date, server)
    replaceJournal(server)
    setOffline(false)
    draftRef.current = text
    setDraft(text)
    if (text === (server?.content ?? '')) {
      dropWaiting(owner, date)
      setWaiting(undefined)
      setNotice('')
    } else if ((server?.version ?? null) !== base) {
      setConflict({ latest: server, latestLoaded: true, message: CHANGED_ELSEWHERE })
      setNotice('')
    } else if (sendNow) void send(text, base)
  }, [date, owner, replaceJournal, send])

  /** Shows what this device has, so writing is possible before the server answers. */
  const writeWithoutServer = useCallback(() => {
    const kept = waitingJournal(owner, date)
    const recent = recentJournal(owner, date) ?? null
    const base = !kept || kept.version === (recent?.version ?? null) ? recent
      : kept.version === null ? null : { content: '', createdAt: '', date, updatedAt: '', version: kept.version }
    const text = kept?.content ?? base?.content ?? ''
    replaceJournal(base)
    draftRef.current = text
    setDraft(text)
    setWaiting(kept?.content)
    setOffline(true)
  }, [date, owner, replaceJournal])

  const loadJournal = useCallback(async () => {
    loadControllerRef.current?.abort()
    const controller = new AbortController()
    loadControllerRef.current = controller
    const requestId = ++requestIdRef.current
    setLoading(true)
    setError('')
    setNotice('')
    setConflict(undefined)
    let writing = false
    const slow = isNativeApp ? window.setTimeout(() => {
      if (controller.signal.aborted || requestId !== requestIdRef.current) return
      writing = true
      writeWithoutServer()
      setLoading(false)
    }, START_WRITING_MS) : undefined
    try {
      const result = await journalApi.get(date, controller.signal)
      if (controller.signal.aborted || requestId !== requestIdRef.current) return
      if (writing) {
        // Someone may be typing or saving by now; this joins both sides like any reconnection.
        if (idleRef.current) void reconnectRef.current()
        return
      }
      const kept = waitingJournal(owner, date)
      if (kept) {
        setWaiting(kept.content)
        settle(result.journal, kept.content, kept.version, true)
      } else settle(result.journal, result.journal?.content ?? '', result.journal?.version ?? null, false)
    } catch (caught) {
      if (controller.signal.aborted || requestId !== requestIdRef.current) return
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.')
        return
      }
      if (isUnreachable(caught)) {
        if (!writing) writeWithoutServer()
        return
      }
      if (writing) {
        setError(journalErrorMessage(caught, 'load'))
        return
      }
      journalRef.current = undefined
      setJournal(undefined)
      setError(journalErrorMessage(caught, 'load'))
    } finally {
      window.clearTimeout(slow)
      if (!controller.signal.aborted && requestId === requestIdRef.current) setLoading(false)
    }
  }, [date, onUnauthorized, owner, settle, writeWithoutServer])

  useEffect(() => {
    const timer = window.setTimeout(() => void loadJournal(), 0)
    return () => {
      window.clearTimeout(timer)
      requestIdRef.current += 1
      loadControllerRef.current?.abort()
      mutationControllerRef.current?.abort()
      conflictControllerRef.current?.abort()
    }
  }, [loadJournal])

  // Pick up edits made on another device, but never while something here is unsaved or in progress.
  useResume((hiddenMs) => {
    if (hiddenMs > STALE_AFTER_MS && !dirty && !busy && !mediaBusy && !conflict && !pendingAction) void loadJournal()
  })

  // Without a connection, keep asking quietly; then send what was saved and compare what was not.
  const idle = !busy && !mediaBusy && !conflict && !pendingAction && !loading
  const reconnect = useCallback(async () => {
    if (!navigator.onLine) return
    const controller = new AbortController()
    conflictControllerRef.current?.abort()
    conflictControllerRef.current = controller
    try {
      const { journal: server } = await journalApi.get(date, controller.signal)
      if (controller.signal.aborted) return
      const base = journalRef.current ?? null
      const text = draftRef.current
      if (text === (base?.content ?? '')) settle(server, server?.content ?? '', server?.version ?? null, false)
      else settle(server, text, base?.version ?? null, text === waiting)
    } catch (caught) {
      if (!controller.signal.aborted && caught instanceof ApiError && caught.status === 401) onUnauthorized('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.')
    }
  }, [date, onUnauthorized, settle, waiting])
  useEffect(() => {
    idleRef.current = idle
    reconnectRef.current = reconnect
  }, [idle, reconnect])
  useEffect(() => {
    if (!idle || (!offline && waiting === undefined)) return
    const retry = () => void reconnect()
    const timer = window.setInterval(retry, RETRY_MS)
    window.addEventListener('online', retry)
    return () => { window.clearInterval(timer); window.removeEventListener('online', retry) }
  }, [idle, offline, reconnect, waiting])

  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  const continuePending = useCallback(() => {
    const action = pendingAction
    setPendingAction(undefined)
    action?.()
  }, [pendingAction])

  const requestAction = useCallback((next: () => void) => {
    const continueThroughMedia = () => {
      if (mediaRef.current) mediaRef.current.requestLeave(next)
      else next()
    }
    if (!unsaved) {
      continueThroughMedia()
      return
    }
    setPendingAction(() => continueThroughMedia)
  }, [unsaved])

  useEffect(() => registerNavigationGuard(requestAction), [registerNavigationGuard, requestAction])

  const saveDraft = useCallback(async () => {
    if (busy || mediaBusy || journal === undefined || conflict) return false
    if (draft.trim().length === 0 && mediaCount === 0) {
      setError(journal ? 'Nhật ký không thể chỉ có khoảng trắng. Hãy dùng Xóa nếu muốn xóa nhật ký.' : 'Hãy nhập nội dung trước khi lưu nhật ký.')
      textareaRef.current?.focus()
      return false
    }
    if (draft.length > CONTENT_MAX_LENGTH) {
      setError(`Nội dung vượt quá ${CONTENT_MAX_LENGTH.toLocaleString('vi-VN')} ký tự.`)
      return false
    }

    return send(draft, journal?.version ?? null)
  }, [busy, conflict, draft, journal, mediaBusy, mediaCount, send])

  const acceptMediaVersion = useCallback((version: number | null) => {
    const current = journalRef.current
    if (version === null) {
      replaceJournal(null)
      return
    }
    const now = new Date().toISOString()
    replaceJournal(current ? { ...current, updatedAt: now, version } : {
      content: '',
      createdAt: now,
      date,
      updatedAt: now,
      version,
    })
  }, [date, replaceJournal])

  const saveThenContinue = useCallback(async () => {
    if (await saveDraft()) continuePending()
  }, [continuePending, saveDraft])

  const discardThenContinue = useCallback(() => {
    setDraft(waiting ?? journalRef.current?.content ?? '')
    setError('')
    setConflict(undefined)
    continuePending()
  }, [continuePending, waiting])

  const deleteCurrentJournal = useCallback(async () => {
    const current = journalRef.current
    if (!current || busy) return
    if (!await confirmAction(`Xóa nhật ký ngày ${formatLocalDate(date)}? Thao tác này không thể hoàn tác.`, 'Xóa')) return
    mutationControllerRef.current?.abort()
    const controller = new AbortController()
    mutationControllerRef.current = controller
    setBusy('deleting')
    setError('')
    setNotice('')
    try {
      await journalApi.delete(date, current.version, controller.signal)
      dropWaiting(owner, date)
      rememberJournal(owner, date, null)
      if (controller.signal.aborted) return
      replaceJournal(null)
      setWaiting(undefined)
      setDraft('')
      setConflict(undefined)
      setNotice('Đã xóa nhật ký.')
      window.setTimeout(() => mediaRef.current?.reload(), 0)
    } catch (caught) {
      if (controller.signal.aborted) return
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized('Phiên đăng nhập đã hết hạn. Nhật ký chưa được xóa.')
      } else if (caught instanceof ApiError && (caught.status === 409 || caught.status === 404)) {
        startConflict('Nhật ký trên máy chủ đã thay đổi hoặc bị xóa ở nơi khác nên chưa thể xóa bằng phiên bản cũ.')
      } else {
        setError(journalErrorMessage(caught, 'delete'))
      }
    } finally {
      if (!controller.signal.aborted) setBusy(undefined)
    }
  }, [busy, date, onUnauthorized, owner, replaceJournal, startConflict])

  const requestDelete = useCallback(() => requestAction(() => void deleteCurrentJournal()), [deleteCurrentJournal, requestAction])

  async function readLatestForConflict() {
    conflictControllerRef.current?.abort()
    const controller = new AbortController()
    conflictControllerRef.current = controller
    setConflictLoading(true)
    setConflict((current) => current ? { ...current, loadError: undefined } : current)
    try {
      const result = await journalApi.get(date, controller.signal)
      if (controller.signal.aborted) return
      replaceJournal(result.journal)
      setConflict((current) => current ? { ...current, latest: result.journal, latestLoaded: true } : current)
      window.setTimeout(() => mediaRef.current?.reload(), 0)
    } catch (caught) {
      if (controller.signal.aborted) return
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized('Phiên đăng nhập đã hết hạn. Bản nháp chưa được lưu.')
      } else {
        setConflict((current) => current ? { ...current, loadError: journalErrorMessage(caught, 'load') } : current)
      }
    } finally {
      if (!controller.signal.aborted) setConflictLoading(false)
    }
  }

  const refreshJournalForMedia = useCallback(async (message: string) => {
    conflictControllerRef.current?.abort()
    const controller = new AbortController()
    conflictControllerRef.current = controller
    setConflictLoading(true)
    try {
      const result = await journalApi.get(date, controller.signal)
      if (controller.signal.aborted) return undefined
      replaceJournal(result.journal)
      setConflict({ latest: result.journal, latestLoaded: true, message })
      return result.journal?.version ?? null
    } catch (caught) {
      if (controller.signal.aborted) return undefined
      if (caught instanceof ApiError && caught.status === 401) onUnauthorized('Phiên đăng nhập đã hết hạn. Bản nháp chưa được lưu.')
      else setConflict((current) => ({ latest: current?.latest ?? journalRef.current ?? null, latestLoaded: false, loadError: journalErrorMessage(caught, 'load'), message }))
      return undefined
    } finally {
      if (!controller.signal.aborted) setConflictLoading(false)
    }
  }, [date, onUnauthorized, replaceJournal])

  async function useLatestVersion() {
    if (!conflict?.latestLoaded) return
    if (!await confirmAction('Dùng bản mới nhất sẽ bỏ bản nháp đang viết. Bạn có chắc chắn?', 'Bỏ bản nháp')) return
    dropWaiting(owner, date)
    setWaiting(undefined)
    setDraft(conflict.latest?.content ?? '')
    setConflict(undefined)
    setError('')
    setNotice('Đã dùng bản mới nhất từ máy chủ.')
  }

  function keepDraft() {
    if (!conflict?.latestLoaded) return
    setConflict(undefined)
    setError('')
    setNotice(conflict.latest ? 'Đang giữ bản nháp. Hãy đối chiếu, chỉnh nội dung rồi bấm Lưu để dùng phiên bản mới nhất.' : 'Bản trên máy chủ đã bị xóa. Bấm Lưu khi muốn tạo lại từ bản nháp.')
    window.setTimeout(() => textareaRef.current?.focus(), 0)
  }

  const statusText = loading ? 'Đang tải…' : busy === 'saving' ? 'Đang lưu…' : busy === 'deleting' ? 'Đang xóa…' : unsaved ? 'Chưa lưu' : waiting !== undefined ? 'Chờ gửi' : offline ? 'Mất kết nối' : journal ? 'Đã lưu' : 'Chưa có nhật ký'
  const showCharacterCount = draft.length >= CONTENT_MAX_LENGTH * 0.9

  return <section className="content-card journal-card" aria-labelledby={`journal-title-${date}`}>
    <div className="section-heading journal-heading">
      <div><h2 id={`journal-title-${date}`}>Nhật ký</h2><p>{formatLocalDate(date)}</p></div>
      <span className={`journal-status${dirty || offline ? ' is-dirty' : ''}`} aria-live="polite">{statusText}</span>
    </div>
    <MoodPicker date={date} onUnauthorized={onUnauthorized} />
    <JournalStickers key={`stickers-${date}`} date={date} onUnauthorized={onUnauthorized} />
    {loading && (preview ? <p className="journal-preview">{preview}</p> : <div className="loading-panel compact" role="status">Đang tải nhật ký…</div>)}
    {!loading && journal === undefined && <div className="error-panel" role="alert">
      <p>{error}</p><button className="secondary-button" type="button" onClick={() => void loadJournal()}>Thử lại</button>
    </div>}
    {!loading && journal !== undefined && <>
      {offline && <p className="form-message" role="status">Chưa kết nối được với DayTrail. Bạn vẫn viết và bấm lưu được, nhật ký sẽ tự gửi khi có mạng. Ảnh cần có mạng để thêm.{!journal && waiting === undefined && ' Nếu ngày này đã có nhật ký, bạn sẽ được đối chiếu trước khi gửi.'}</p>}
      {!journal && !draft && !offline && <p className="journal-empty">Chưa có nhật ký cho ngày này.</p>}
      <label className="field journal-field"><span>Nội dung nhật ký</span>
        <textarea ref={textareaRef} value={draft} maxLength={CONTENT_MAX_LENGTH} rows={7} disabled={Boolean(busy)} placeholder="Viết lại điều bạn muốn ghi nhớ trong ngày…" onChange={(event) => { setDraft(event.target.value); setError(''); setNotice('') }} />
      </label>
      {showCharacterCount && <div className="journal-meta"><span>{draft.length.toLocaleString('vi-VN')} / {CONTENT_MAX_LENGTH.toLocaleString('vi-VN')} ký tự</span></div>}
      {!offline && <MediaManager
        ref={mediaRef}
        owner={{ type: 'journal', date, journalVersion: journal?.version ?? null }}
        disabled={Boolean(busy) || Boolean(conflict)}
        onBusyChange={setMediaBusy}
        onImageCountChange={setMediaCount}
        onJournalConflict={startConflict}
        onJournalRefresh={refreshJournalForMedia}
        onJournalVersionChange={acceptMediaVersion}
        onUnauthorized={onUnauthorized}
      />}
      {error && <p className="form-message error" role="alert">{error}</p>}
      {notice && <p className="form-message success" role="status">{notice}</p>}
      {conflict && <div className="journal-conflict" role="alert">
        <h3>Nhật ký có thay đổi ở nơi khác</h3>
        <p>{conflict.message}</p>
        {!conflict.latestLoaded && <button className="secondary-button" type="button" disabled={conflictLoading} onClick={() => void readLatestForConflict()}>{conflictLoading ? 'Đang đọc…' : 'Đọc bản mới nhất để đối chiếu'}</button>}
        {conflict.loadError && <p className="form-message error">{conflict.loadError}</p>}
        {conflict.latestLoaded && <>
          <div className="journal-latest">
            <strong>Bản mới nhất trên máy chủ</strong>
            {conflict.latest ? <pre>{conflict.latest.content}</pre> : <p>Nhật ký này đã bị xóa ở nơi khác.</p>}
          </div>
          <div className="dialog-actions">
            <button className="secondary-button" type="button" onClick={useLatestVersion}>Dùng bản mới nhất</button>
            <button className="primary-button" type="button" onClick={keepDraft}>Giữ bản nháp để chỉnh</button>
          </div>
        </>}
      </div>}
      <div className="journal-actions">
        {journal && !offline && <button className="danger-button" type="button" disabled={Boolean(busy)} onClick={requestDelete}>Xóa nhật ký</button>}
        <button className="primary-button" type="button" disabled={Boolean(busy) || mediaBusy || !dirty || Boolean(conflict)} onClick={() => void saveDraft()}>{busy === 'saving' ? 'Đang lưu…' : dirty && !unsaved ? 'Gửi lại' : 'Lưu nhật ký'}</button>
      </div>
    </>}
    {pendingAction && <DialogFrame labelledBy="journal-unsaved-title" onClose={() => setPendingAction(undefined)}>
      <h2 id="journal-unsaved-title">Nhật ký chưa được lưu</h2>
      <p>Bạn có thay đổi chưa lưu cho ngày {formatLocalDate(date)}. Bạn muốn làm gì trước khi tiếp tục?</p>
      {!isNativeApp && <p className="field-help">Khi đóng hoặc tải lại trang, trình duyệt chỉ có thể hiện cảnh báo chung và không cho tùy chỉnh nội dung.</p>}
      <div className="dialog-actions stacked-mobile">
        <button className="primary-button" type="button" disabled={Boolean(busy) || Boolean(conflict)} onClick={() => void saveThenContinue()}>{busy === 'saving' ? 'Đang lưu…' : 'Lưu và tiếp tục'}</button>
        <button className="secondary-button" type="button" disabled={Boolean(busy)} onClick={discardThenContinue}>Bỏ thay đổi</button>
        <button className="text-button" type="button" disabled={Boolean(busy)} onClick={() => setPendingAction(undefined)}>Tiếp tục chỉnh</button>
      </div>
    </DialogFrame>}
  </section>
}
