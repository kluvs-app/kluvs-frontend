import type { AttendanceRoster, RsvpStatus } from '../types'
import type { AttendancePerson } from '../utils/attendance'
import { meFirst } from '../utils/attendance'
import { ATTENDANCE_EMPTY_LABEL, ATTENDANCE_EMPTY_PAST_LABEL, ATTENDANCE_LIST_ALL_MAX, ATTENDANCE_LIST_SHOWN } from '../constants/attendance'
import AttendanceAnswer from './AttendanceAnswer'
import AttendanceGroups from './AttendanceGroups'
import AttendanceMemberRow from './AttendanceMemberRow'
import AttendanceTally from './AttendanceTally'

interface AttendanceColumnProps {
  roster: AttendanceRoster
  people: AttendancePerson[]
  isPast: boolean
  onChange: (status: RsvpStatus | null) => void
  onOpenRoster: () => void
}

export default function AttendanceColumn({ roster, people, isPast, onChange, onOpenRoster }: AttendanceColumnProps) {
  const listsEveryone = people.length <= ATTENDANCE_LIST_ALL_MAX
  const shown = meFirst(people).slice(0, ATTENDANCE_LIST_SHOWN)

  return (
    <section aria-label="Attendance" className="space-y-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="t-eyebrow text-[var(--color-text-secondary)]">Attendance</h2>
        <span className="t-title-s t-feature text-[var(--color-text-secondary)]">{people.length}</span>
      </div>

      <div className="rounded-card border border-[var(--color-divider)] bg-[var(--color-bg-raised)] p-4">
        <AttendanceAnswer roster={roster} isPast={isPast} onChange={onChange} />
      </div>

      {people.length === 0 ? (
        <p className="t-caption t-feature">{isPast ? ATTENDANCE_EMPTY_PAST_LABEL : ATTENDANCE_EMPTY_LABEL}</p>
      ) : listsEveryone ? (
        <AttendanceGroups people={people} />
      ) : (
        <div>
          <AttendanceTally people={people} isPast={isPast} />
          <ul className="mt-2">
            {shown.map(p => <AttendanceMemberRow key={p.memberId} person={p} />)}
          </ul>
          <div className="flex items-center justify-between gap-3 pt-2">
            <span className="t-caption">+ {people.length - shown.length} more</span>
            <button
              onClick={onOpenRoster}
              className="t-label text-[var(--color-label-variant)] hover:text-primary transition-colors duration-[120ms]"
            >
              See all ›
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
