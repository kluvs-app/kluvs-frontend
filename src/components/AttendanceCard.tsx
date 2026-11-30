import type { AttendanceRoster, RsvpStatus } from '../types'
import type { AttendancePerson } from '../utils/attendance'
import { meFirst } from '../utils/attendance'
import { ATTENDANCE_EMPTY_LABEL, ATTENDANCE_EMPTY_PAST_LABEL } from '../constants/attendance'
import AvatarStack from './ui/AvatarStack'
import AttendanceAnswer from './AttendanceAnswer'
import AttendanceTally from './AttendanceTally'

interface AttendanceCardProps {
  roster: AttendanceRoster
  people: AttendancePerson[]
  currentMemberId: number | null
  isPast: boolean
  onChange: (status: RsvpStatus | null) => void
  onOpenRoster: () => void
}

export default function AttendanceCard({
  roster,
  people,
  currentMemberId,
  isPast,
  onChange,
  onOpenRoster,
}: AttendanceCardProps) {
  return (
    <section
      aria-label="Attendance"
      className="rounded-card border border-[var(--color-divider)] bg-[var(--color-bg-raised)]"
    >
      <div className="p-4">
        <AttendanceAnswer roster={roster} isPast={isPast} onChange={onChange} />
      </div>
      <div className="border-t border-[var(--color-divider)]">
        {people.length === 0 ? (
          <p className="t-caption t-feature p-4">{isPast ? ATTENDANCE_EMPTY_PAST_LABEL : ATTENDANCE_EMPTY_LABEL}</p>
        ) : (
          <button
            onClick={onOpenRoster}
            aria-label="See everyone's answers"
            className="w-full flex items-center gap-3 p-4 text-left"
          >
            <AvatarStack
              members={meFirst(people).map(p => ({ id: p.memberId, name: p.name, avatar_path: p.avatarPath }))}
              size="md"
              currentMemberId={currentMemberId}
              borderColor="var(--color-bg-raised)"
            />
            <div className="flex-1 min-w-0">
              <AttendanceTally people={people} isPast={isPast} />
            </div>
            <span className="material-symbols-outlined text-[var(--color-text-meta)]" style={{ fontSize: 20 }} aria-hidden="true">
              chevron_right
            </span>
          </button>
        )}
      </div>
    </section>
  )
}
