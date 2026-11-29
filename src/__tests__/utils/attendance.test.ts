import { describe, it, expect } from 'vitest'
import { toAttendancePeople, meFirst, peopleWithStatus, attendanceCounts } from '../../utils/attendance'
import { mockClubMembers } from './mocks'
import type { AttendanceRoster } from '../../types'

const roster: AttendanceRoster = {
  my_status: 'yes',
  total_members: 4,
  responses: [
    { member_id: 3, name: 'Jane Smith', status: 'yes' },
    { member_id: 2, name: 'Regular User', status: 'no' },
    { member_id: 1, name: 'Admin User', status: 'yes' },
    { member_id: 99, name: null, status: 'maybe' },
  ],
}

describe('toAttendancePeople', () => {
  const people = toAttendancePeople(roster, mockClubMembers, 1)

  it('sorts by answer, the current member first in their group, then by name', () => {
    expect(people.map(p => p.memberId)).toEqual([1, 3, 99, 2])
  })

  it('takes name, handle and avatar from the club member', () => {
    expect(people[1]).toMatchObject({ name: 'Jane Smith', handle: '@jane_smith', avatarPath: null, isMe: false })
    expect(people[0]).toMatchObject({ avatarPath: 'avatars/admin-user.jpg', isMe: true })
  })

  it('falls back when the member is no longer in the club', () => {
    expect(people[2]).toMatchObject({ name: 'Former member', handle: null })
  })

  it('groups, orders and counts', () => {
    expect(peopleWithStatus(people, 'yes').map(p => p.memberId)).toEqual([1, 3])
    expect(meFirst(toAttendancePeople(roster, mockClubMembers, 2)).map(p => p.memberId)).toEqual([2, 1, 3, 99])
    expect(attendanceCounts(people)).toEqual([
      { status: 'yes', count: 2 },
      { status: 'maybe', count: 1 },
      { status: 'no', count: 1 },
    ])
  })

  it('leaves zero counts out', () => {
    expect(attendanceCounts(peopleWithStatus(people, 'no'))).toEqual([{ status: 'no', count: 1 }])
  })
})
