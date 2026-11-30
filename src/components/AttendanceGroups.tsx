import type { AttendancePerson } from '../utils/attendance'
import { peopleWithStatus } from '../utils/attendance'
import { RSVP_GROUP_LABELS, RSVP_ORDER } from '../constants/attendance'
import AttendanceMemberRow from './AttendanceMemberRow'

interface AttendanceGroupsProps {
  people: AttendancePerson[]
}

export default function AttendanceGroups({ people }: AttendanceGroupsProps) {
  return (
    <div className="space-y-5">
      {RSVP_ORDER.map(status => {
        const group = peopleWithStatus(people, status)
        if (group.length === 0) return null
        return (
          <section key={status} aria-label={RSVP_GROUP_LABELS[status]}>
            <h3 className="t-eyebrow text-[var(--color-text-secondary)] mb-1">
              {RSVP_GROUP_LABELS[status]} · {group.length}
            </h3>
            <ul>
              {group.map(p => <AttendanceMemberRow key={p.memberId} person={p} />)}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
