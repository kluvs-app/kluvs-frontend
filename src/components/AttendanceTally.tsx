import type { RsvpStatus } from '../types'
import type { AttendancePerson } from '../utils/attendance'
import { attendanceCounts } from '../utils/attendance'

interface AttendanceTallyProps {
  people: AttendancePerson[]
  isPast: boolean
}

const UPCOMING_LABELS: Record<RsvpStatus, string> = { yes: 'going', maybe: 'maybe', no: 'not going' }
// Attendance records answers, not who actually came, so a past discussion reports what people said.
const PAST_LABELS: Record<RsvpStatus, string> = { yes: 'said yes', maybe: 'maybe', no: 'said no' }

export default function AttendanceTally({ people, isPast }: AttendanceTallyProps) {
  const labels = isPast ? PAST_LABELS : UPCOMING_LABELS
  return (
    <p className="t-caption">
      {attendanceCounts(people).map(({ status, count }, i) => (
        <span key={status}>
          {i > 0 && ' · '}
          {status === 'yes' ? (
            <span className="t-label text-[var(--color-label-variant)]">{count} {labels[status]}</span>
          ) : (
            `${count} ${labels[status]}`
          )}
        </span>
      ))}
    </p>
  )
}
