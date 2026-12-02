// Labelled toggle pill — design-system/docs/buttons.md § Toggle. Same shape as TriggerPill
// (32 high, 1px outline, no fill). Off: grey border and text with the off label. On: copper
// border and text, a leading check and the on label. The pill is as wide as its widest state:
// both states are laid in the same grid cell and the inactive one stays invisible but measured.
interface TogglePillProps {
  pressed: boolean
  onChange: (pressed: boolean) => void
  offLabel: string
  onLabel: string
  disabled?: boolean
  className?: string
}

export default function TogglePill({ pressed, onChange, offLabel, onLabel, disabled = false, className = '' }: TogglePillProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={() => onChange(!pressed)}
      className={[
        't-fine-print inline-grid items-center h-8 px-4 rounded-full border bg-transparent whitespace-nowrap shrink-0 transition-colors duration-[120ms] disabled:cursor-not-allowed disabled:opacity-60',
        pressed
          ? 'border-primary text-primary'
          : 'border-[var(--color-divider)] text-[var(--color-text-secondary)] enabled:hover:text-[var(--color-text-primary)]',
        className,
      ].join(' ')}
    >
      <span className={`col-start-1 row-start-1 flex items-center justify-center ${pressed ? 'invisible' : ''}`} aria-hidden={pressed}>
        {offLabel}
      </span>
      <span className={`col-start-1 row-start-1 flex items-center justify-center gap-1 -ml-1 ${pressed ? '' : 'invisible'}`} aria-hidden={!pressed}>
        <span className="material-symbols-outlined" style={{ fontSize: 16 }} aria-hidden="true">check</span>
        {onLabel}
      </span>
    </button>
  )
}
