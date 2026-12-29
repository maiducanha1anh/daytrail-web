import { Camera } from '@capacitor/camera'

// Matches the server's 2,560 px limit, so nothing useful is lost before upload.
const MAX_EDGE = 2_560

/** Opens the phone camera and returns the photo, or undefined when the user cancels. */
export async function takePhoto(): Promise<File | undefined> {
  let path: string | undefined
  try {
    const photo = await Camera.takePhoto({ correctOrientation: true, quality: 85, saveToGallery: false, targetHeight: MAX_EDGE, targetWidth: MAX_EDGE })
    path = photo.webPath
  } catch (error: unknown) {
    if (error instanceof Error && /cancel/i.test(error.message)) return undefined
    throw error
  }
  if (!path) throw new Error('Camera returned no photo')
  const blob = await (await fetch(path)).blob()
  return new File([blob], `anh-chup-${Date.now()}.jpg`, { type: 'image/jpeg' })
}
