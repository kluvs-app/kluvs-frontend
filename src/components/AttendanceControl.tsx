import type { AttendanceRoster, RsvpStatus } from '../types'
import { RSVP_TINT_CLASSES } from '../constants/attendance'
import Icon from './ui/Icon'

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
      <Icon name="ic_check" size={13} />
    ),
  },
  {
    value: 'maybe',
    icon: (
      <Icon name="ic_help" size={13} />
    ),
  },
  {
    value: 'no',
    icon: (
      <Icon name="ic_close" size={13} />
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
