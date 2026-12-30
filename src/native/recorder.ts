/** The longest clip, long enough for one moment and about 2 MB. */
export const CLIP_MAX_MS = 5_000
// Shorter than this is a slow tap, so only the photo is kept.
const CLIP_MIN_MS = 500

export type Capture = { clip?: File; file: File }

// MP4 first, because it plays on iPhone, Android and every browser.
const CLIP_TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm']

const clipType = typeof MediaRecorder === 'undefined' ? undefined : CLIP_TYPES.find((type) => MediaRecorder.isTypeSupported(type))

export const canRecordClips = Boolean(clipType)

/** Opens the camera inside DayTrail. Without microphone permission the clips are silent instead of impossible. */
export async function openCamera(facingMode: 'environment' | 'user') {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('No in-app camera')
  const video = { facingMode: { ideal: facingMode }, height: { ideal: 1_080 }, width: { ideal: 1_440 } }
  if (!canRecordClips) return navigator.mediaDevices.getUserMedia({ video })
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: true, video })
  } catch {
    return navigator.mediaDevices.getUserMedia({ video })
  }
}

export function closeCamera(stream: MediaStream | undefined) {
  stream?.getTracks().forEach((track) => track.stop())
}

/** The picture on screen right now, as a photo. */
export async function capturePhoto(video: HTMLVideoElement) {
  const canvas = document.createElement('canvas')
  canvas.width = video.videoWidth
  canvas.height = video.videoHeight
  canvas.getContext('2d')?.drawImage(video, 0, 0)
  // toBlob waits for an idle moment, which takes seconds while the camera is playing.
  const data = canvas.toDataURL('image/jpeg', .92).split(',')[1]
  if (!data || !video.videoWidth) throw new Error('Camera returned no photo')
  return new File([Uint8Array.from(atob(data), (letter) => letter.charCodeAt(0))], `anh-chup-${Date.now()}.jpg`, { type: 'image/jpeg' })
}

/** Records until `stop` is called. The first frame becomes the photo that represents the clip. */
export function recordClip(stream: MediaStream, video: HTMLVideoElement) {
  const firstFrame = capturePhoto(video)
  const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 96_000, mimeType: clipType, videoBitsPerSecond: 2_800_000 })
  const chunks: Blob[] = []
  const startedAt = Date.now()
  let length = 0
  const result = new Promise<Capture>((resolve, reject) => {
    recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data) }
    recorder.onerror = () => reject(new Error('Recording failed'))
    recorder.onstop = () => {
      const type = (recorder.mimeType || clipType || 'video/mp4').split(';')[0]
      const clip = (length || Date.now() - startedAt) >= CLIP_MIN_MS && chunks.length > 0
        ? new File(chunks, `khoanh-khac.${type === 'video/webm' ? 'webm' : 'mp4'}`, { type })
        : undefined
      firstFrame.then((file) => resolve({ clip, file }), reject)
    }
  })
  recorder.start()
  return {
    result,
    stop() {
      if (recorder.state === 'inactive') return
      length = Date.now() - startedAt
      recorder.stop()
    },
  }
}
