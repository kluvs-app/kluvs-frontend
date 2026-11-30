import type { AttendanceRoster, RsvpStatus } from '../types'
import { RSVP_TINT_CLASSES } from '../constants/attendance'

interface AttendanceControlProps {
  roster: AttendanceRoster
  /** The member's new answer; `null` when they select their current one again to clear it. */
  onChange: (status: RsvpStatus | null) => void
  disabled?: boolean
}

const SEGMENTS: Array<{ value: RsvpStatus; icon: React.ReactNode }> = [
  {
    value: 'yes',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    ),
  },
  {
    value: 'maybe',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" /><line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    ),
  },
  {
    value: 'no',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    ),
  },
]

export default function AttendanceControl({ roster, onChange, disabled = false }: AttendanceControlProps) {
  return (
    <div role="group" aria-label="Your answer" className="inline-flex items-stretch border border-[var(--color-divider)] rounded-full overflow-hidden">
      {SEGMENTS.map(({ value, icon }, i) => {
        const isSelected = roster.my_status === value
        return (
          <button
            key={value}
            onClick={() => onChange(isSelected ? null : value)}
            disabled={disabled}
            aria-label={`RSVP ${value}`}
            aria-pressed={isSelected}
            title={value.charAt(0).toUpperCase() + value.slice(1)}
            className={[
              'no-touch-target flex items-center justify-center w-7 h-7 transition-colors duration-[180ms]',
              isSelected
                ? RSVP_TINT_CLASSES[value]
                : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-bg-elevated)] hover:text-[var(--color-text-primary)]',
              i > 0 ? 'border-l border-[var(--color-divider)]' : '',
              disabled ? 'cursor-not-allowed opacity-70' : '',
            ].join(' ')}
          >
            {icon}
          </button>
        )
      })}
    </div>
  )
}
