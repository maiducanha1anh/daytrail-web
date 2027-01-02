import { ApiError } from '../../api'
import { MAX_UPLOAD_BYTES } from './files'

// The server keeps at most this many pixels on the long side, so a larger upload is only wasted time.
const MAX_EDGE = 2_560
const THUMBNAIL_EDGE = 480
const QUALITY = .88
// A small JPEG, such as one from DayTrail's own camera, is sent as it is.
const SMALL_ENOUGH_BYTES = 1_200_000

export type ShrunkPhoto = { file: File; thumbnail?: Blob }

const shrunk = new WeakMap<File, Promise<ShrunkPhoto>>()

function draw(source: HTMLCanvasElement | HTMLImageElement, width: number, height: number, edge: number) {
  const scale = Math.min(1, edge / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No canvas')
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
  return canvas
}

function encode(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('No picture')), 'image/jpeg', QUALITY))
}

/** JPEG has no transparency, so a picture that uses it must keep its own format. */
function isSeeThrough(canvas: HTMLCanvasElement) {
  const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data
  if (!pixels) return true
  for (let index = 3; index < pixels.length; index += 4) if (pixels[index] < 255) return true
  return false
}

async function shrink(file: File): Promise<ShrunkPhoto> {
  const url = URL.createObjectURL(file)
  try {
    const picture = new Image()
    picture.src = url
    await picture.decode()
    const { naturalHeight: height, naturalWidth: width } = picture
    const full = draw(picture, width, height, MAX_EDGE)
    const small = draw(full, full.width, full.height, THUMBNAIL_EDGE)
    if (file.type !== 'image/jpeg' && isSeeThrough(small)) return { file }
    const thumbnail = await encode(small)
    const fits = Math.max(width, height) <= MAX_EDGE
    if (fits && file.type === 'image/jpeg' && file.size <= SMALL_ENOUGH_BYTES) return { file, thumbnail }
    const blob = await encode(full)
    // iPhones free a canvas late and allow only so much of it.
    full.width = 0
    if (fits && blob.size >= file.size) return { file, thumbnail }
    return { file: new File([blob], `${file.name.replace(/\.[^.]*$/, '') || 'anh'}.jpg`, { type: 'image/jpeg' }), thumbnail }
  } catch {
    // The server still checks the original and says what is wrong with it.
    return { file }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/**
 * Makes a photo as small as the server would, before it is sent. The result is remembered for the
 * file: it can be prepared while the person still writes a caption, and a second try sends the same bytes.
 */
export function shrinkPhoto(file: File) {
  const ready = shrunk.get(file) ?? shrink(file)
  shrunk.set(file, ready)
  return ready
}

export async function photoToSend(file: File) {
  const photo = await shrinkPhoto(file)
  if (photo.file.size > MAX_UPLOAD_BYTES) throw new ApiError('Ảnh này lớn hơn giới hạn 8 MiB. Hãy chọn ảnh khác.', 413)
  return photo
}
