import type { KeyboardEvent } from 'react'

// Tab strip — design-system/docs/navigation.md § 4. 48 high (component.tab-strip.height) on a
// divider hairline, Label-family tabs, a 2px copper underline (component.tab-strip.indicator-height)
// on the active one. The parent owns the selection and renders the panel with
// id `${idPrefix}-panel-${id}` and aria-labelledby `${idPrefix}-tab-${id}`.
interface TabStripTab {
  id: string
  label: string
}

interface TabStripProps {
  tabs: TabStripTab[]
  activeId: string
  onChange: (id: string) => void
  idPrefix: string
  label: string
}

export default function TabStrip({ tabs, activeId, onChange, idPrefix, label }: TabStripProps) {
  // Arrow keys move between tabs (WAI-ARIA tabs pattern); only the active tab is in the tab order.
  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const index = tabs.findIndex(t => t.id === activeId)
    const next = tabs[(index + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length]
    onChange(next.id)
    document.getElementById(`${idPrefix}-tab-${next.id}`)?.focus()
  }

  return (
    <div role="tablist" aria-label={label} onKeyDown={handleKeyDown} className="flex h-12 gap-6 border-b border-[var(--color-divider)]">
      {tabs.map(tab => {
        const isActive = tab.id === activeId
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${tab.id}`}
            aria-selected={isActive}
            aria-controls={`${idPrefix}-panel-${tab.id}`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onChange(tab.id)}
            className={[
              't-label relative h-full -mb-px border-b-2 transition-colors duration-[120ms]',
              isActive
                ? 'border-primary text-[var(--color-text-primary)]'
                : 'border-transparent text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]',
            ].join(' ')}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}
