import type { AttendancePerson } from '../utils/attendance'
import { getAvatarUrl } from '../supabase'
import Avatar from './ui/Avatar'

interface AttendanceMemberRowProps {
  person: AttendancePerson
}

export default function AttendanceMemberRow({ person }: AttendanceMemberRowProps) {
  return (
    <li className="flex items-center gap-3 py-2">
      <Avatar
        name={person.name}
        userId={String(person.memberId)}
        imageUrl={person.avatarPath ? getAvatarUrl(person.avatarPath) : null}
        isOwn={person.isMe}
        size="lg"
      />
      <div className="min-w-0">
        <p className="t-label text-[var(--color-text-primary)] truncate">
          {person.name}
          {person.isMe && <span className="text-[var(--color-text-meta)]"> (you)</span>}
        </p>
        {person.handle && <p className="t-fine-print truncate">{person.handle}</p>}
      </div>
    </li>
  )
}
