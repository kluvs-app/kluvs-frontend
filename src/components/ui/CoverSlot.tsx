import { useState, type ReactNode } from 'react'

interface CoverSlotProps {
  imageUrl?: string | null
  width?: number
  height?: number
  className?: string
  alt?: string
  shadow?: boolean
  children?: ReactNode
}

/** A book cover. The no-cover board shows behind it while it loads, and when there is none. */
export default function CoverSlot({
  imageUrl,
  width,
  height,
  className,
  alt = 'Book cover',
  shadow,
  children,
}: CoverSlotProps) {
  // Kept per URL, so a new cover starts over
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null)
  const isLoaded = !!imageUrl && imageUrl === loadedUrl

  return (
    <div
      style={{ width, height }}
      className={`relative shrink-0 rounded-sm overflow-hidden bg-[var(--color-bg-raised)] ${isLoaded ? '' : 'kluvs-no-cover'} ${shadow ? 'shadow-[0_3px_8px_rgba(0,0,0,0.35)]' : ''} ${className ?? ''}`}
    >
      {imageUrl && imageUrl !== failedUrl && (
        <img
          // Without a key, the previous cover stays up until the new one loads
          key={imageUrl}
          src={imageUrl}
          alt={alt}
          className={`absolute inset-0 w-full h-full object-cover ${isLoaded ? '' : 'opacity-0'}`}
          onLoad={() => setLoadedUrl(imageUrl)}
          onError={() => setFailedUrl(imageUrl)}
        />
      )}
      {children}
    </div>
  )
}
