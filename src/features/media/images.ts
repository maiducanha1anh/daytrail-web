import { dropKeptImage, keepImage, keptImage, keptPeriod } from '../../kept'
import { mediaApi } from './api'
import type { MediaAsset } from './types'

// The file behind an address never changes, so one download serves every screen that shows it.
const LIMITS = { full: 12, thumbnail: 400 }
const shown = { full: new Map<string, string>(), thumbnail: new Map<string, string>() }
const loading = new Map<string, Promise<string>>()

const kindOf = (path: string) => path.includes('variant=thumbnail') ? 'thumbnail' : 'full'

/** The local address of a picture that was already downloaded. */
export function loadedImage(path: string) {
  if (path.startsWith('blob:')) return path
  const urls = shown[kindOf(path)]
  const url = urls.get(path)
  if (url) {
    urls.delete(path)
    urls.set(path, url)
  }
  return url
}

async function download(path: string) {
  const period = keptPeriod()
  const small = kindOf(path) === 'thumbnail'
  let image = small ? await keptImage(path) : undefined
  if (!image) {
    image = await mediaApi.file(path)
    if (small) void keepImage(path, image, period)
  }
  return show(path, image, period)
}

function show(path: string, image: Blob, period: number) {
  const url = URL.createObjectURL(image)
  if (period !== keptPeriod()) return url
  const urls = shown[kindOf(path)]
  urls.set(path, url)
  const [oldest] = urls
  if (urls.size > LIMITS[kindOf(path)] && oldest) {
    urls.delete(oldest[0])
    // A picture that is on screen stays there; only its address stops working.
    URL.revokeObjectURL(oldest[1])
  }
  return url
}

/** Uses a picture that is already on this device, such as one that was just sent. */
export function rememberImage(path: string, image: Blob, period: number) {
  if (period !== keptPeriod() || loadedImage(path)) return
  show(path, image, period)
  if (kindOf(path) === 'thumbnail') void keepImage(path, image, period)
}

export function loadImage(path: string) {
  const ready = loadedImage(path)
  if (ready) return Promise.resolve(ready)
  const current = loading.get(path)
  if (current) return current
  const next = download(path).finally(() => { if (loading.get(path) === next) loading.delete(path) })
  loading.set(path, next)
  return next
}

/** Removes a deleted picture from this device. */
export function forgetImage(image: MediaAsset) {
  for (const path of [image.thumbnailUrl, image.fullUrl]) {
    const urls = shown[kindOf(path)]
    const url = urls.get(path)
    if (url) URL.revokeObjectURL(url)
    urls.delete(path)
    dropKeptImage(path)
  }
}

export function forgetImages() {
  loading.clear()
  for (const urls of Object.values(shown)) {
    urls.forEach((url) => URL.revokeObjectURL(url))
    urls.clear()
  }
}
