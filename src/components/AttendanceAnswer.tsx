import type { AttendanceRoster, RsvpStatus } from '../types'
import { RSVP_CHIP_LABELS, RSVP_TINT_CLASSES } from '../constants/attendance'
import AttendanceControl from './AttendanceControl'

interface AttendanceAnswerProps {
  roster: AttendanceRoster
  isPast: boolean
  onChange: (status: RsvpStatus | null) => void
}

export default function AttendanceAnswer({ roster, isPast, onChange }: AttendanceAnswerProps) {
  if (isPast) {
    return (
      <div className="flex items-center justify-between gap-3">
        <p className="t-label text-[var(--color-text-primary)]">
          {roster.my_status ? 'You said you’d go' : 'You didn’t answer'}
        </p>
        {roster.my_status && (
          <span className={`t-label rounded-sm px-2 py-0.5 ${RSVP_TINT_CLASSES[roster.my_status]}`}>
            {RSVP_CHIP_LABELS[roster.my_status]}
          </span>
        )}
      </div>
    )
  }

  return (
    <div className="flex items-center justify-between gap-3">
      <p className="t-label text-[var(--color-text-primary)]">Are you going?</p>
      <AttendanceControl roster={roster} onChange={onChange} />
    </div>
  )
}
