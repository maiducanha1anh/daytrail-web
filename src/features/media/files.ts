const MAX_FILE_BYTES = 8 * 1024 * 1024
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
  if (file.size > MAX_FILE_BYTES) return `${fileLabel(file)}: lớn hơn giới hạn 8 MiB.`
  return undefined
}
