import { type ReactNode, useEffect, useRef, useState } from 'react'
import { ApiError } from '../../api'
import { useAutoRetry } from '../../useAutoRetry'
import { mediaApi } from './api'
import { loadedImage, loadImage } from './images'

const NEAR_SCREEN = '400px'

/**
 * Loads a private file with the session, once it is close to the visible part of the page.
 * `children` can show it as something other than an image; such a file is not kept.
 * `preview` is a smaller picture to show until the real one is here.
 */
export function PrivateImage({ alt, children, className = '', failure = 'Chưa tải được ảnh.', onUnauthorized, path, preview, showRetry = true }: {
  alt: string
  children?: (url: string) => ReactNode
  className?: string
  failure?: string
  onUnauthorized: () => void
  path: string
  preview?: string
  showRetry?: boolean
}) {
  const isFile = Boolean(children)
  const [result, setResult] = useState<{ error?: string; key: string; url?: string }>({ key: '' })
  const [nearPath, setNearPath] = useState<string>()
  const [revision, setRevision] = useState(0)
  const placeRef = useRef<HTMLDivElement>(null)
  const requestKey = `${path}:${revision}`
  const current = result.key === requestKey ? result : undefined
  // Already downloaded: shown in the first frame, without a loading state.
  const [ready, setReady] = useState(() => ({ path, url: isFile ? undefined : loadedImage(path) }))
  if (ready.path !== path) setReady({ path, url: isFile ? undefined : loadedImage(path) })
  const readyUrl = ready.path === path ? ready.url : undefined
  // With a preview the picture was opened on purpose, so it does not wait to be scrolled to.
  const near = Boolean(preview) || nearPath === path

  useEffect(() => {
    const place = placeRef.current
    if (readyUrl || near || !place) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNearPath(path)
    }, { rootMargin: NEAR_SCREEN })
    observer.observe(place)
    return () => observer.disconnect()
  }, [near, path, readyUrl])

  useEffect(() => {
    if (readyUrl || !near) return
    const controller = new AbortController()
    let fileUrl: string | undefined
    const file = isFile
      ? mediaApi.file(path, controller.signal).then((blob) => {
          if (!controller.signal.aborted) fileUrl = URL.createObjectURL(blob)
          return fileUrl
        })
      : loadImage(path)
    file.then((url) => {
      if (!controller.signal.aborted) setResult({ key: requestKey, url })
    }).catch((caught: unknown) => {
      if (controller.signal.aborted) return
      if (caught instanceof ApiError && caught.status === 401) {
        onUnauthorized()
        return
      }
      setResult({
        error: caught instanceof ApiError && caught.status === 503 ? 'Kho ảnh đang gián đoạn.' : failure,
        key: requestKey,
      })
    })
    return () => {
      controller.abort()
      if (fileUrl) URL.revokeObjectURL(fileUrl)
    }
  }, [failure, isFile, near, onUnauthorized, path, readyUrl, requestKey])

  useAutoRetry(current?.error !== undefined, () => setRevision((value) => value + 1))

  const url = readyUrl ?? current?.url
  if (url) return children ? children(url) : <img className={`${className}${readyUrl ? '' : ' is-fresh'}`} src={url} alt={alt} decoding="async" />
  if (current?.error) return <div className={`private-image-state ${className}`} role="alert"><span>{current.error}</span>{showRetry && <button type="button" onClick={() => setRevision((value) => value + 1)}>Thử lại</button>}</div>
  const previewUrl = preview && loadedImage(preview)
  if (previewUrl) return <div className="private-image-preview" role="status" aria-label={children ? 'Đang tải…' : 'Đang tải ảnh…'}><img className={className} src={previewUrl} alt="" /></div>
  return <div ref={placeRef} className={`private-image-state is-loading ${className}`} role="status">{children ? 'Đang tải…' : 'Đang tải ảnh…'}</div>
}
