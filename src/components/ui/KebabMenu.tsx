import { useState, useRef, useEffect } from 'react'

export interface KebabMenuItem {
  label: string
  onClick: () => void
  danger?: boolean
}

interface KebabMenuProps {
  items: KebabMenuItem[]
  /** Accessible name of the trigger (default "Open menu"). */
  label?: string
}

export default function KebabMenu({ items, label = 'Open menu' }: KebabMenuProps) {
  const [isOpen, setIsOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }

    document.addEventListener('click', handleClickOutside)
    return () => document.removeEventListener('click', handleClickOutside)
  }, [isOpen])

  return (
    <div ref={menuRef} className="relative inline-block">
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label={label}
        className="inline-flex items-center justify-center w-6 h-6 rounded-md transition-colors duration-[120ms] hover:bg-[var(--color-bg-elevated)] text-[var(--color-text-secondary)]"
      >
        <span className="flex items-center gap-0.5">
          <span className="w-0.5 h-0.5 rounded-full bg-current" />
          <span className="w-0.5 h-0.5 rounded-full bg-current" />
          <span className="w-0.5 h-0.5 rounded-full bg-current" />
        </span>
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1 bg-[var(--color-bg-elevated)] border border-[var(--color-divider)] rounded-lg shadow-lg z-50 min-w-[150px] overflow-hidden">
          {items.map((item, idx) => (
            <button
              key={idx}
              onClick={() => {
                item.onClick()
                setIsOpen(false)
              }}
              className={[
                't-caption w-full text-left px-4 py-2 transition-colors duration-[120ms]',
                item.danger
                  ? 'text-danger hover:bg-danger/10'
                  : 'text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)]',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
