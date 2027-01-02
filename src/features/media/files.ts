/** The server's limit, for the photo as it is sent. */
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024
// Photos are made smaller before they are sent; this only keeps out files a phone cannot open.
const MAX_FILE_BYTES = 60 * 1024 * 1024
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export function fileLabel(file: File) {
  return file.name || 'Ảnh đã chọn'
}

/** The reason this file cannot be uploaded, or undefined when it can. */
export function validationMessage(file: File) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (file.type === 'image/heic' || file.type === 'image/heif' || extension === 'heic' || extension === 'heif') {
    return `${fileLabel(file)}: chưa hỗ trợ HEIC/HEIF. Hãy chọn JPEG, PNG hoặc WebP.`
  }
  if (!ACCEPTED_TYPES.has(file.type)) return `${fileLabel(file)}: định dạng chưa hỗ trợ. Hãy chọn JPEG, PNG hoặc WebP.`
  if (file.size > MAX_FILE_BYTES) return `${fileLabel(file)}: lớn hơn giới hạn 60 MiB.`
  return undefined
}
