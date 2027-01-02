import { useState } from 'react'
import { PrivateImage } from './PrivateImage'
import type { MediaAsset } from './types'

/** Plays a clip in a loop. It starts silent, so opening a moment never makes a sound in public. */
export function ClipPlayer({ className = '', label, src }: { className?: string; label: string; src: string }) {
  const [muted, setMuted] = useState(true)
  return <div className={`clip-player ${className}`}>
    <video src={src} autoPlay loop muted={muted} playsInline aria-label={label} />
    <button type="button" onClick={() => setMuted(!muted)} aria-pressed={!muted}>{muted ? 'Bật tiếng' : 'Tắt tiếng'}</button>
  </div>
}

/** The full photo, or the clip when the moment has one. */
export function MediaView({ alt, className, image, onUnauthorized }: { alt: string; className?: string; image: MediaAsset; onUnauthorized: () => void }) {
  if (!image.videoUrl) return <PrivateImage className={className} path={image.fullUrl} preview={image.thumbnailUrl} alt={alt} onUnauthorized={onUnauthorized} />
  return <PrivateImage className={className} path={image.videoUrl} preview={image.thumbnailUrl} alt={alt} onUnauthorized={onUnauthorized} failure="Chưa tải được video.">{(url) => <ClipPlayer src={url} label={alt} />}</PrivateImage>
}

/** Marks a thumbnail that opens a clip. */
export function ClipBadge({ image }: { image: MediaAsset }) {
  return image.videoUrl ? <ClipIcon /> : null
}

export function ClipIcon() {
  return <span className="clip-badge" role="img" aria-label="Video"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg></span>
}
