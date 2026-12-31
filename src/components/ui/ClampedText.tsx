import { useLayoutEffect, useRef, useState } from 'react'

interface ClampedTextProps {
  text: string | null
  expanded: boolean
  onExpand: () => void
  className?: string
}

/** Text cut at 6 lines, with "Read more" only when something is cut. There is no "Read less". */
export default function ClampedText({ text, expanded, onExpand, className }: ClampedTextProps) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [isClamped, setIsClamped] = useState(false)

  useLayoutEffect(() => {
    const el = ref.current
    setIsClamped(!!el && !expanded && el.scrollHeight > el.clientHeight)
  }, [text, expanded])

  return (
    <>
      <p
        ref={ref}
        className={`t-body-m text-[var(--color-text-primary)] break-words ${className ?? ''} ${expanded ? '' : 'line-clamp-6'}`}
      >
        {text}
      </p>
      {isClamped && (
        <button
          type="button"
          onClick={onExpand}
          className="no-touch-target t-label text-[var(--color-label-variant)] mt-1 hover:underline"
        >
          Read more
        </button>
      )}
    </>
  )
}
