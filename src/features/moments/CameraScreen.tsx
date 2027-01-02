import { useEffect, useRef, useState } from 'react'
import { haptic } from '../../effects'
import { canRecordClips, CLIP_MAX_MS, closeCamera, hasLamp, openCamera, photoFrom, recordClip, squareOf, switchLamp, type Capture } from '../../native/recorder'
import { showDarkScreen } from '../../theme'
import { validationMessage } from '../media/files'
import { type CameraPainter, createPainter, type FilterName, filters, paintStamp, stampText } from './filters'

// Holding the button this long starts a clip; anything shorter takes a photo.
const HOLD_MS = 280
const PREVIEW_MAX = 720
// Time for the camera to get used to the light.
const FLASH_MS = 380
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms))

type CameraState = { facing: 'environment' | 'user'; lamp?: boolean; silent?: boolean; status: 'blocked' | 'ready' | 'starting' }

/** DayTrail's own camera: tap for a photo, hold for a short clip, swipe for another look. */
export function CameraScreen({ onCapture, onClose, onUsePhoneCamera }: {
  onCapture: (capture: Capture) => void
  onClose: () => void
  onUsePhoneCamera: () => void
}) {
  const [camera, setCamera] = useState<CameraState>({ facing: 'environment', status: 'starting' })
  const [attempt, setAttempt] = useState(0)
  const [recording, setRecording] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<FilterName>('goc')
  const [flash, setFlash] = useState(false)
  const [lit, setLit] = useState(false)
  const [clock, setClock] = useState('')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const painterRef = useRef<CameraPainter | undefined>(undefined)
  const swipeRef = useRef<{ x: number; y: number } | undefined>(undefined)
  const filterRowRef = useRef<HTMLDivElement>(null)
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
        setCamera({ facing, lamp: hasLamp(stream), silent: stream.getAudioTracks().length === 0, status: 'ready' })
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

  useEffect(showDarkScreen, [])

  // The look is painted over the camera picture; the plain one shows the camera itself.
  useEffect(() => {
    const canvas = canvasRef.current
    const video = videoRef.current
    if (filter === 'goc' || status !== 'ready' || !canvas || !video) return
    painterRef.current ??= createPainter(canvas)
    const painter = painterRef.current
    if (!painter) return
    const size = Math.min(PREVIEW_MAX, Math.round(canvas.clientWidth * window.devicePixelRatio) || PREVIEW_MAX)
    let frame = 0
    const paint = () => {
      if (!video.paused) painter.draw(video, size, filter, facing === 'user')
      frame = window.requestAnimationFrame(paint)
    }
    paint()
    return () => window.cancelAnimationFrame(frame)
  }, [facing, filter, status])

  useEffect(() => {
    if (filter !== 'co-dien') return
    const tick = () => setClock(stampText(new Date()))
    const first = window.setTimeout(tick, 0)
    const timer = window.setInterval(tick, 5_000)
    return () => { window.clearTimeout(first); window.clearInterval(timer) }
  }, [filter])

  useEffect(() => {
    const row = filterRowRef.current
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && chosen) row.scrollTo({ behavior: 'smooth', left: chosen.offsetLeft - (row.clientWidth - chosen.clientWidth) / 2 })
  }, [filter])

  function chooseFilter(name: FilterName) {
    if (busyRef.current || name === filter) return
    haptic()
    setError('')
    setFilter(name)
  }

  function endSwipe(x: number, y: number) {
    const start = swipeRef.current
    swipeRef.current = undefined
    if (!start || Math.abs(x - start.x) < 36 || Math.abs(x - start.x) < Math.abs(y - start.y)) return
    const index = filters.findIndex((item) => item.name === filter) + (x < start.x ? 1 : -1)
    chooseFilter(filters[(index + filters.length) % filters.length].name)
  }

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
    haptic()
    void finish(flash ? withLight(() => freeze(video)) : freeze(video))
  }

  /** Lights the scene with the lamp, or with a white screen for the front camera. */
  async function withLight(take: () => Promise<Capture>) {
    const stream = streamRef.current
    const useLamp = facing === 'environment' && stream !== undefined
    if (useLamp) await switchLamp(stream, true)
    else setLit(true)
    await wait(FLASH_MS)
    try {
      return await take()
    } finally {
      if (useLamp) void switchLamp(stream, false)
      setLit(false)
    }
  }

  async function freeze(video: HTMLVideoElement): Promise<Capture> {
    const painter = filter === 'goc' ? undefined : painterRef.current
    const canvas = canvasRef.current
    let square: HTMLCanvasElement
    if (painter && canvas) {
      const shown = canvas.width
      painter.draw(video, Math.min(video.videoWidth, video.videoHeight), filter, false)
      square = squareOf(canvas)
      // Back to what was on screen, before anyone can see the change.
      painter.draw(video, shown, filter, facing === 'user')
      const context = square.getContext('2d')
      if (filter === 'co-dien' && context) paintStamp(context, square.width, stampText(new Date()))
    } else square = squareOf(video)
    // The picture freezes at once, even while a slow phone is still preparing the file.
    video.pause()
    return { file: await photoFrom(square) }
  }

  function choosePhoto(file: File | undefined) {
    if (!file) return
    const problem = validationMessage(file)
    if (problem) setError(problem)
    else onCapture({ file })
  }

  function startClip() {
    holdRef.current = undefined
    const video = videoRef.current
    const stream = streamRef.current
    if (!video || !stream || busyRef.current) return
    if (filter !== 'goc') return setError('Video chưa dùng được bộ lọc. Chọn Gốc rồi giữ nút để quay.')
    haptic()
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
      <button className="camera-round" type="button" onClick={onClose} aria-label="Đóng máy ảnh"><CameraIcon path="M6 6l12 12M18 6 6 18" /></button>
      <h2 id="camera-title">Khoảnh khắc</h2>
      <label className="camera-round media-picker" aria-label="Chọn ảnh có sẵn"><CameraIcon path="M4 6.5h16v13H4zM4 16l4.5-4.5 3.5 3.5 3-3 5 5M15.5 10.2a.6.6 0 1 0 0-.1M7 3.5h10" /><input type="file" disabled={recording} accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={(event) => { choosePhoto(event.target.files?.[0]); event.target.value = '' }} /></label>
    </header>
    <div className="camera-stage">
      <div className="camera-view" onPointerDown={(event) => { swipeRef.current = { x: event.clientX, y: event.clientY } }} onPointerUp={(event) => endSwipe(event.clientX, event.clientY)} onPointerCancel={() => { swipeRef.current = undefined }}>
        <video ref={videoRef} className={facing === 'user' ? 'is-mirrored' : undefined} muted playsInline aria-label="Hình từ máy ảnh" />
        <canvas ref={canvasRef} hidden={filter === 'goc' || status !== 'ready'} aria-hidden="true" />
        {filter === 'co-dien' && status === 'ready' && <span className="camera-stamp" aria-hidden="true">{clock}</span>}
        {filter !== 'goc' && status === 'ready' && <span key={filter} className="camera-look" aria-hidden="true">{filters.find((item) => item.name === filter)?.label}</span>}
        {status === 'starting' && <p className="camera-message" role="status">Đang mở máy ảnh…</p>}
        {status === 'blocked' && <div className="camera-message" role="alert">
          <p>DayTrail chưa dùng được máy ảnh. Hãy cho phép Máy ảnh trong phần cài đặt của điện thoại.</p>
          <button className="secondary-button" type="button" onClick={() => restart(facing)}>Thử lại</button>
        </div>}
        {recording && <span className="camera-recording" role="status">Đang quay</span>}
      </div>
    </div>
    <div className="camera-controls">
      <div ref={filterRowRef} className="camera-filters" role="group" aria-label="Bộ lọc">{filters.map((item) => <button key={item.name} type="button" aria-pressed={item.name === filter} disabled={recording} onClick={() => chooseFilter(item.name)}>{item.label}</button>)}</div>
      <div className="camera-buttons">
        <button className="camera-round" type="button" aria-pressed={flash} aria-label="Đèn flash" disabled={recording || status !== 'ready' || (facing === 'environment' && !camera.lamp)} onClick={() => { haptic(); setFlash(!flash) }}><CameraIcon path={flash ? 'M13 3 6 13.5h5L10 21l7.5-11H12z' : 'M13 3l-3.2 4.8M7.8 10.8 6 13.5h5L10 21l4.2-6.2M12.8 10h4.7l-1.7 2.5M4 4l16 16'} /></button>
        <button ref={shutterRef} className="camera-shutter" type="button" disabled={status !== 'ready'} aria-label={canRecordClips ? 'Chụp ảnh, giữ để quay video' : 'Chụp ảnh'}
          onClick={(event) => { if (event.detail === 0) takePhoto() }} onContextMenu={(event) => event.preventDefault()}
          onPointerCancel={() => release(true)} onPointerDown={press} onPointerUp={() => release(false)}>
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle className="camera-ring" cx="50" cy="50" r="46" /><circle className="camera-progress" cx="50" cy="50" r="46" pathLength="1" style={{ animationDuration: `${CLIP_MAX_MS}ms` }} /></svg>
          <span aria-hidden="true" />
        </button>
        <button className="camera-round" type="button" aria-label="Đổi camera trước, sau" disabled={recording || status === 'starting'} onClick={() => { haptic(); restart(facing === 'user' ? 'environment' : 'user') }}><CameraIcon path="M4 11a8 8 0 0 1 14-4.5L20 9M20 4v5h-5M20 13a8 8 0 0 1-14 4.5L4 15M4 20v-5h5" /></button>
      </div>
      <p className={error ? 'camera-hint is-error' : 'camera-hint'} role={error ? 'alert' : undefined}>{error || (recording ? 'Thả tay để dừng' : canRecordClips && filter === 'goc' ? 'Chạm để chụp, giữ để quay' : 'Chạm để chụp')}{!error && !recording && camera.silent && canRecordClips && filter === 'goc' && status === 'ready' && <small>Chưa có quyền micro nên video sẽ không có tiếng</small>}</p>
      <button className="camera-other" type="button" disabled={recording} onClick={onUsePhoneCamera}>Dùng máy ảnh của điện thoại</button>
    </div>
    {lit && <div className="camera-light" aria-hidden="true" />}
  </div>
}

function CameraIcon({ path }: { path: string }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path} /></svg>
}
