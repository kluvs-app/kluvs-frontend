import type { AttendanceRoster, ClubMember, RsvpStatus } from '../types'
import { RSVP_ORDER } from '../constants/attendance'

/** One answer in a roster, joined with the club member who gave it. */
export interface AttendancePerson {
  memberId: number
  name: string
  handle: string | null
  avatarPath: string | null
  status: RsvpStatus
  isMe: boolean
}

/**
 * Join a roster's answers with the club's members (for handle and avatar) and sort
 * them the way every attendance list shows them: by answer (Going, Maybe, Not going),
 * the current member first within their group, then by name.
 */
export function toAttendancePeople(
  roster: AttendanceRoster,
  members: ClubMember[],
  currentMemberId: number | null,
): AttendancePerson[] {
  const byId = new Map(members.map(m => [m.id, m]))
  return roster.responses
    .map(r => {
      const m = byId.get(r.member_id)
      return {
        memberId: r.member_id,
        name: m?.name ?? r.name ?? 'Former member',
        handle: m ? `@${m.handle.replace(/^@/, '')}` : null,
        avatarPath: m?.avatar_path ?? null,
        status: r.status,
        isMe: r.member_id === currentMemberId,
      }
    })
    .sort((a, b) =>
      RSVP_ORDER.indexOf(a.status) - RSVP_ORDER.indexOf(b.status)
      || Number(b.isMe) - Number(a.isMe)
      || a.name.localeCompare(b.name)
    )
}

/** The people who gave one answer, in list order. */
export function peopleWithStatus(people: AttendancePerson[], status: RsvpStatus): AttendancePerson[] {
  return people.filter(p => p.status === status)
}

/** Avatar Stack and web-column preview order: the current member first, then by answer. */
export function meFirst(people: AttendancePerson[]): AttendancePerson[] {
  return [...people.filter(p => p.isMe), ...people.filter(p => !p.isMe)]
}

/** Answer counts in display order, leaving out zero counts. */
export function attendanceCounts(people: AttendancePerson[]): Array<{ status: RsvpStatus; count: number }> {
  return RSVP_ORDER
    .map(status => ({ status, count: peopleWithStatus(people, status).length }))
    .filter(c => c.count > 0)
}
