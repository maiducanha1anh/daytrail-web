import type { MediaAsset } from './types'

/** "2 ảnh, 1 video" for a day. */
export function mediaCount(images: MediaAsset[]) {
  const clips = images.filter((image) => image.videoUrl).length
  return [images.length - clips && `${images.length - clips} ảnh`, clips && `${clips} video`].filter(Boolean).join(', ')
}
