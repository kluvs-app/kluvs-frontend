import type { ReactNode } from 'react'

// Switch row — design-system/docs/switch.md. A 48 × 28 pill track with a 22 thumb inset 3,
// label (and optional supporting text) on the left, switch trailing. The whole row toggles.
// "On" swaps the surface colors (labelVariant track, background thumb); never copper.
interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: ReactNode
  supportingText?: ReactNode
  disabled?: boolean
  className?: string
}

export default function Switch({ checked, onChange, label, supportingText, disabled = false, className = '' }: SwitchProps) {
  const track = disabled
    ? checked ? 'bg-[var(--color-text-disabled)]' : 'bg-[var(--color-divider)]'
    : checked ? 'bg-[var(--color-label-variant)]' : 'bg-[var(--color-divider)]'
  const thumb = disabled
    ? checked ? 'bg-[var(--color-divider)]' : 'bg-[var(--color-text-disabled)]'
    : checked ? 'bg-[var(--color-bg)]' : 'bg-[var(--color-text-meta)]'

  return (
    <label className={`inline-flex items-center gap-3 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${className}`}>
      <span className="flex flex-col min-w-0">
        <span className={`t-label ${disabled ? 'text-[var(--color-text-disabled)]' : 'text-[var(--color-text-primary)]'}`}>
          {label}
        </span>
        {supportingText && (
          <span className={`t-caption ${disabled ? 'text-[var(--color-text-disabled)]' : ''}`}>{supportingText}</span>
        )}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative shrink-0 w-12 h-7 rounded-full transition-colors duration-[180ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none disabled:cursor-not-allowed ${track}`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-[3px] left-[3px] w-[22px] h-[22px] rounded-full transition-[transform,background-color] duration-[180ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${checked ? 'translate-x-5' : 'translate-x-0'} ${thumb}`}
        />
      </button>
    </label>
  )
}
