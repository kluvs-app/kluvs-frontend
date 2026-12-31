import { useEffect, useRef, useState } from 'react'
import Icon from './ui/Icon'

interface HardcoverCreditProps {
  /** The book's page on Hardcover. */
  url: string
}

// Room the popover needs to the right of the icon; without it, it opens to the left
const POPOVER_WIDTH = 170

/** Info icon that credits Hardcover, with the required link, on hover, tap or keyboard. */
export default function HardcoverCredit({ url }: HardcoverCreditProps) {
  const [open, setOpen] = useState(false)
  const [alignRight, setAlignRight] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handleMouseDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', handleMouseDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleMouseDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  const show = () => {
    const left = ref.current?.getBoundingClientRect().left ?? 0
    setAlignRight(left + POPOVER_WIDTH > window.innerWidth)
    setOpen(true)
  }

  return (
    <div
      ref={ref}
      className="relative inline-flex"
      // Mouse only: on touch, the pointer leaves right after the tap and would close it
      onPointerEnter={e => { if (e.pointerType === 'mouse') show() }}
      onPointerLeave={e => { if (e.pointerType === 'mouse') setOpen(false) }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
    >
      <button
        type="button"
        onClick={show}
        aria-label="Book data source"
        aria-expanded={open}
        className="flex items-center justify-center w-7 h-7 rounded-full text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors duration-[120ms]"
      >
        <Icon name="ic_info" size={16} />
      </button>

      {open && (
        // Padding instead of a margin, so the mouse can reach the link without leaving
        <div className={`absolute top-full pt-1 z-20 ${alignRight ? 'right-0' : 'left-0'}`}>
          <p className="t-fine-print w-max px-3 py-2 rounded-lg border border-[var(--color-divider)] bg-[var(--color-bg-elevated)] shadow-lg text-[var(--color-text-secondary)]">
            Book data from{' '}
            <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
              Hardcover
            </a>
          </p>
        </div>
      )}
    </div>
  )
}
