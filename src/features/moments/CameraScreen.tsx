import { useEffect, useRef, useState } from 'react'
import { canRecordClips, capturePhoto, CLIP_MAX_MS, closeCamera, openCamera, recordClip, type Capture } from '../../native/recorder'
import { formatLocalDate, todayKey } from '../tasks/date'

// Holding the button this long starts a clip; anything shorter takes a photo.
const HOLD_MS = 280

type CameraState = { facing: 'environment' | 'user'; ratio?: string; silent?: boolean; status: 'blocked' | 'ready' | 'starting' }

/** DayTrail's own camera: tap for a photo, hold for a short clip. */
export function CameraScreen({ onCapture, onClose, onUsePhoneCamera }: {
  onCapture: (capture: Capture) => void
  onClose: () => void
  onUsePhoneCamera: () => void
}) {
  const [camera, setCamera] = useState<CameraState>({ facing: 'environment', status: 'starting' })
  const [attempt, setAttempt] = useState(0)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const shutterRef = useRef<HTMLButtonElement>(null)
  const streamRef = useRef<MediaStream | undefined>(undefined)
  const holdRef = useRef<number | undefined>(undefined)
  const clipRef = useRef<ReturnType<typeof recordClip> | undefined>(undefined)
  const busyRef = useRef(false)
  const openRef = useRef(true)
  const onCloseRef = useRef(onClose)
  const { facing, status } = camera

  useEffect(() => { onCloseRef.current = onClose })

  // The camera is released whenever the app is in the background, and opened again on return.
  useEffect(() => {
    let current = true
    async function open() {
      try {
        const stream = await openCamera(facing)
        const video = videoRef.current
        if (!current || !video) return closeCamera(stream)
        streamRef.current = stream
        video.srcObject = stream
        await video.play()
        if (!current) return
        setCamera({ facing, ratio: `${video.videoWidth} / ${video.videoHeight}`, silent: stream.getAudioTracks().length === 0, status: 'ready' })
      } catch {
        if (current) setCamera({ facing, status: 'blocked' })
      }
    }
    void open()
    return () => {
      current = false
      closeCamera(streamRef.current)
      streamRef.current = undefined
    }
  }, [attempt, facing])

  useEffect(() => {
    openRef.current = true
    const previousOverflow = document.body.style.overflow
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    document.body.style.overflow = 'hidden'
    shutterRef.current?.focus()
    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // The review underneath also listens for Escape and must stay open.
      event.stopImmediatePropagation()
      event.preventDefault()
      onCloseRef.current()
    }
    const handleVisibility = () => {
      window.clearTimeout(holdRef.current)
      if (document.hidden) {
        clipRef.current?.stop()
        closeCamera(streamRef.current)
      } else {
        setCamera((value) => ({ ...value, status: 'starting' }))
        setAttempt((value) => value + 1)
      }
    }
    document.addEventListener('keydown', handleKey, true)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      openRef.current = false
      window.clearTimeout(holdRef.current)
      clipRef.current?.stop()
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKey, true)
      document.removeEventListener('visibilitychange', handleVisibility)
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [])

  async function finish(capture: Promise<Capture>) {
    try {
      const result = await capture
      if (openRef.current) onCapture(result)
    } catch {
      if (!openRef.current) return
      setError('Chưa lưu được hình vừa rồi. Hãy thử lại.')
      void videoRef.current?.play().catch(() => undefined)
    } finally {
      busyRef.current = false
      clipRef.current = undefined
      if (openRef.current) setRecording(false)
    }
  }

  function takePhoto() {
    const video = videoRef.current
    if (!video || busyRef.current || status !== 'ready') return
    busyRef.current = true
    const photo = capturePhoto(video)
    // The picture freezes at once, even while a slow phone is still preparing the file.
    video.pause()
    void finish(photo.then((file) => ({ file })))
  }

  function startClip() {
    holdRef.current = undefined
    const video = videoRef.current
    const stream = streamRef.current
    if (!video || !stream || busyRef.current) return
    try {
      const clip = recordClip(stream, video)
      busyRef.current = true
      clipRef.current = clip
      setRecording(true)
      const limit = window.setTimeout(() => clip.stop(), CLIP_MAX_MS)
      void finish(clip.result.finally(() => window.clearTimeout(limit)))
    } catch {
      setError('Điện thoại này chưa quay được video trong DayTrail. Bạn vẫn chụp ảnh được.')
    }
  }

  function press(event: React.PointerEvent<HTMLButtonElement>) {
    if (status !== 'ready' || busyRef.current || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setError('')
    holdRef.current = window.setTimeout(canRecordClips ? startClip : () => undefined, HOLD_MS)
  }

  function release(cancelled: boolean) {
    if (clipRef.current) return clipRef.current.stop()
    if (holdRef.current === undefined) return
    window.clearTimeout(holdRef.current)
    holdRef.current = undefined
    if (!cancelled) takePhoto()
  }

  function restart(next: 'environment' | 'user') {
    setError('')
    setCamera({ facing: next, status: 'starting' })
    setAttempt((value) => value + 1)
  }

  return <div className={`camera-screen${recording ? ' is-recording' : ''}`} role="dialog" aria-modal="true" aria-labelledby="camera-title">
    <header className="camera-heading">
      <h2 id="camera-title">Khoảnh khắc</h2>
      <button className="camera-close" type="button" onClick={onClose} aria-label="Đóng máy ảnh">×</button>
    </header>
    <div className="camera-stage">
      <figure className="camera-card">
        <div className="camera-view" style={camera.ratio ? { aspectRatio: camera.ratio } : undefined}>
          <video ref={videoRef} className={facing === 'user' ? 'is-mirrored' : undefined} muted playsInline aria-label="Hình từ máy ảnh" />
          {status === 'starting' && <p className="camera-message" role="status">Đang mở máy ảnh…</p>}
          {status === 'blocked' && <div className="camera-message" role="alert">
            <p>DayTrail chưa dùng được máy ảnh. Hãy cho phép Máy ảnh trong phần cài đặt của điện thoại.</p>
            <button className="secondary-button" type="button" onClick={() => restart(facing)}>Thử lại</button>
          </div>}
          {recording && <span className="camera-recording" role="status">Đang quay</span>}
        </div>
        <figcaption>{formatLocalDate(todayKey())}</figcaption>
      </figure>
    </div>
    <div className="camera-controls">
      <p className={error ? 'camera-hint is-error' : 'camera-hint'} role={error ? 'alert' : undefined}>{error || (recording ? 'Thả tay để dừng' : canRecordClips ? 'Chạm để chụp, giữ để quay' : 'Chạm để chụp')}{!error && !recording && camera.silent && canRecordClips && status === 'ready' && <small>Chưa có quyền micro nên video sẽ không có tiếng</small>}</p>
      <div className="camera-buttons">
        <button className="camera-side" type="button" disabled={recording} onClick={onUsePhoneCamera}><CameraIcon path="M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z" /><span>Máy ảnh gốc</span></button>
        <button ref={shutterRef} className="camera-shutter" type="button" disabled={status !== 'ready'} aria-label={canRecordClips ? 'Chụp ảnh, giữ để quay video' : 'Chụp ảnh'}
          onClick={(event) => { if (event.detail === 0) takePhoto() }} onContextMenu={(event) => event.preventDefault()}
          onPointerCancel={() => release(true)} onPointerDown={press} onPointerUp={() => release(false)}>
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle className="camera-ring" cx="50" cy="50" r="46" /><circle className="camera-progress" cx="50" cy="50" r="46" pathLength="1" style={{ animationDuration: `${CLIP_MAX_MS}ms` }} /></svg>
          <span aria-hidden="true" />
        </button>
        <button className="camera-side" type="button" disabled={recording || status === 'starting'} onClick={() => restart(facing === 'user' ? 'environment' : 'user')}><CameraIcon path="M4 11a8 8 0 0 1 14-4.5L20 9M20 4v5h-5M20 13a8 8 0 0 1-14 4.5L4 15M4 20v-5h5" /><span>Đổi camera</span></button>
      </div>
    </div>
  </div>
}

function CameraIcon({ path }: { path: string }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
}
