import { shrinkPhoto } from '../media/shrink'
import { findSticker, stickerPicture } from '../stickers/stickers'

/** Where a sticker sits: `x`, `y` are its middle as parts of the photo, `size` its height as a part of the photo's width. */
export type PlacedSticker = { angle: number; key: number; name: string; size: number; x: number; y: number }
/** One line at the bottom of the photo, such as the time or the place. */
export type PhotoTag = { ink: string; paper: string; text: string }

// The same measures as .photo-tag in styles.css, for a photo as wide as on screen.
const TAG = { bottom: 16, font: 15, height: 36, padding: 15 }

function paintTag(context: CanvasRenderingContext2D, tag: PhotoTag, scale: number) {
  const { height, width } = context.canvas
  context.font = `700 ${TAG.font * scale}px "Be Vietnam Pro", system-ui, sans-serif`
  const most = width * .88
  const wide = Math.min(most, context.measureText(tag.text).width + TAG.padding * 2 * scale)
  const high = TAG.height * scale
  const top = height - TAG.bottom * scale - high
  context.fillStyle = tag.paper
  context.beginPath()
  const [left, right, round] = [(width - wide) / 2, (width + wide) / 2, high / 2]
  context.arc(left + round, top + round, round, Math.PI / 2, Math.PI * 1.5)
  context.arc(right - round, top + round, round, -Math.PI / 2, Math.PI / 2)
  context.fill()
  context.fillStyle = tag.ink
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(tag.text, width / 2, top + high / 2 + scale, wide - TAG.padding * 2 * scale)
}

/** The photo with its stickers and tag in it, so it looks the same everywhere it is ever opened. */
export async function paintPhoto(file: File, shownWidth: number, stickers: PlacedSticker[], tag: PhotoTag | undefined) {
  const source = (await shrinkPhoto(file)).file
  const url = URL.createObjectURL(source)
  try {
    const picture = new Image()
    picture.src = url
    await Promise.all([picture.decode(), document.fonts.load('700 15px "Be Vietnam Pro"', tag?.text ?? 'a').catch(() => undefined)])
    const canvas = document.createElement('canvas')
    canvas.width = picture.naturalWidth
    canvas.height = picture.naturalHeight
    const context = canvas.getContext('2d')
    if (!context) throw new Error('No canvas')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(picture, 0, 0)
    if (tag) paintTag(context, tag, canvas.width / shownWidth)
    for (const { angle, name, size, x, y } of stickers) {
      const sticker = findSticker(name)
      if (!sticker) continue
      const height = size * canvas.width
      const image = await stickerPicture(sticker)
      context.save()
      context.translate(x * canvas.width, y * canvas.height)
      context.rotate(angle * Math.PI / 180)
      context.drawImage(image, -height * sticker.ratio / 2, -height / 2, height * sticker.ratio, height)
      context.restore()
    }
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error('No picture')), 'image/jpeg', .9))
    canvas.width = 0
    return new File([blob], source.name.replace(/\.[^.]*$/, '.jpg'), { type: 'image/jpeg' })
  } finally {
    URL.revokeObjectURL(url)
  }
}
