import { useState, useRef, useEffect } from 'react'
import type { ShelfValue } from '../types'
import { SHELF_OPTIONS, shelfLabel } from '../constants/shelves'
import Icon from './ui/Icon'

export default function ShelfPill({ shelf, onShelfChange, disabled }: {
  shelf: ShelfValue | null
  onShelfChange: (v: ShelfValue | null) => void
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        disabled={disabled}
        aria-label={shelf ? `Shelf: ${shelfLabel(shelf)}` : 'Add to shelf'}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`flex items-center gap-2 t-label h-[34px] px-4 rounded-full border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
          shelf
            ? 'border-primary text-primary'
            : 'border-[var(--color-divider)] text-[var(--color-text-secondary)] hover:border-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
        }`}
      >
        <Icon name={shelf ? 'ic_shelf' : 'ic_shelf_outlined'} size={14} />
        <span>{shelf ? shelfLabel(shelf) : 'Add to Shelf'}</span>
        <Icon name="ic_chevron_down" size={14} className={`transition-transform duration-[180ms] ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Select shelf"
          className="absolute top-full left-0 mt-1.5 z-20 min-w-[180px] py-1 rounded-xl border border-[var(--color-divider)] bg-[var(--color-bg-elevated)] shadow-xl overflow-hidden"
        >
          {SHELF_OPTIONS.map(({ value, label }) => {
            const isActive = shelf === value
            return (
              <button
                key={label}
                role="option"
                aria-selected={isActive}
                onClick={() => { onShelfChange(value); setOpen(false) }}
                className={`w-full flex items-center justify-between px-4 py-2.5 t-body-m transition-colors text-left ${
                  isActive
                    ? 'text-primary bg-primary/[0.06]'
                    : 'text-[var(--color-text-primary)] hover:bg-[var(--color-bg)]'
                }`}
              >
                <span>{label}</span>
                {isActive && (
                  <Icon name="ic_check" size={16} className="text-primary" />
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
