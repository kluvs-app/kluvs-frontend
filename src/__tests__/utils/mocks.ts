import type { Server, Club, ClubMember, Member, MemberClub, Session, Discussion, Book, AttendanceRoster, RsvpStatus, BoardPost } from '../../types'
import type { AttendancePerson } from '../../utils/attendance'
import { localPartsToScheduledAt } from '../../utils/dates'

const adminClub1: MemberClub = { id: 'club-1', name: 'Book Lovers Club', discord_channel: 'book-club', server_id: 'server-1', join_policy: 'PRIVATE', role: 'admin', joined_at: '2024-01-01T00:00:00Z' }
const adminClub2: MemberClub = { id: 'club-2', name: 'Sci-Fi Readers', discord_channel: 'sci-fi', server_id: 'server-1', join_policy: 'PRIVATE', role: 'admin', joined_at: '2024-01-01T00:00:00Z' }
const memberClub1: MemberClub = { id: 'club-1', name: 'Book Lovers Club', discord_channel: 'book-club', server_id: 'server-1', join_policy: 'PRIVATE', role: 'member', joined_at: '2024-01-15T00:00:00Z' }

// Mock Members
export const mockAdminMember: Member = {
  id: 1,
  user_id: 'admin-user-id',
  name: 'Admin User',
  handle: 'admin_handle',
  books_read: 10,
  clubs: [adminClub1, adminClub2],
  shame_clubs: [],
  platform_metadata: {},
  created_at: '2024-01-01T00:00:00Z',
  discord_id: '111222333444555666',
  avatar_path: 'avatars/admin-user.jpg',
}

export const mockRegularMember: Member = {
  id: 2,
  user_id: 'regular-user-id',
  name: 'Regular User',
  handle: 'regular_handle',
  books_read: 5,
  clubs: [memberClub1],
  shame_clubs: [],
  platform_metadata: {},
  created_at: '2024-01-15T00:00:00Z',
  discord_id: null,
  avatar_path: null,
}

export const mockMember3: Member = {
  id: 3,
  user_id: 'user-3-id',
  name: 'Jane Smith',
  handle: 'jane_smith',
  books_read: 7,
  clubs: [memberClub1],
  shame_clubs: [],
  platform_metadata: {},
  created_at: '2024-02-01T00:00:00Z',
  discord_id: null,
  avatar_path: null,
}

// Mock Books
export const mockBook: Book = {
  id: 1,
  title: 'The Great Gatsby',
  author: 'F. Scott Fitzgerald',
  edition: 'First Edition',
  year: 1925,
  isbn: '978-0-7432-7356-5',
  page_count: 180,
}

export const mockBook2: Book = {
  id: 2,
  title: '1984',
  author: 'George Orwell',
  year: 1949,
  page_count: 328,
}

// Mock Discussions
// scheduled_at values are composed from local date/time parts using the
// test runner's local timezone so display assertions (e.g. "19:30") hold
// regardless of which timezone tests run in.
export const mockDiscussion: Discussion = {
  id: 'discussion-1',
  session_id: 'session-1',
  title: 'Chapter 1-3 Discussion',
  scheduled_at: localPartsToScheduledAt('2024-06-15', '19:30'),
  location: 'Discord Voice Channel',
}

// Board entries on mockDiscussion. Jane Smith (member 3) wrote the post; dates are fixed, so
// override `created_at` where a test needs a relative label.
export const mockBoardPost: BoardPost = {
  id: 'post-1',
  club_id: 'club-1',
  discussion_id: 'discussion-1',
  kind: 'post',
  content: 'Loved the opening chapter.',
  has_spoilers: false,
  author: { member_id: 3, name: 'Jane Smith', handle: 'jane_smith', avatar_path: null },
  created_at: '2024-06-10T12:00:00Z',
  edited_at: null,
}

export const mockReadyEntry: BoardPost = {
  ...mockBoardPost,
  id: 'ready-1',
  kind: 'ready',
  content: null,
}

export const mockDiscussion2: Discussion = {
  id: 'discussion-2',
  session_id: 'session-1',
  title: 'Final Discussion',
  scheduled_at: localPartsToScheduledAt('2024-07-01', '00:00'),
  location: null,
}

// Mock Sessions
export const mockActiveSession: Session = {
  id: 'session-1',
  club_id: 'club-1',
  book: mockBook,
  due_date: '2024-12-31',
  status: 'active',
  started_at: '2024-06-01T00:00:00Z',
  ended_at: null,
  members: [
    { member_id: 1, member_name: 'Alice', is_reading: true, joined_at: '2026-01-01T00:00:00Z' },
    { member_id: 2, member_name: 'Bob', is_reading: false, joined_at: '2026-01-01T00:00:00Z' },
  ],
  discussions: [mockDiscussion, mockDiscussion2],
}

export const mockPastSession: Session = {
  id: 'session-2',
  club_id: 'club-1',
  book: mockBook2,
  due_date: '2024-01-01',
  status: 'finished',
  started_at: '2023-12-01T00:00:00Z',
  ended_at: '2024-01-01T00:00:00Z',
  members: [],
  discussions: [mockDiscussion],
}

// Club responses embed members as ClubMember (club IDs instead of club objects, plus the per-club role).
const toClubMember = ({ id, name, handle, books_read, avatar_path, created_at, clubs }: Member): ClubMember => ({
  id, name, handle, books_read, avatar_path, created_at,
  role: 'member',
  joined_at: '2024-01-01T00:00:00Z',
  clubs: (clubs ?? []).map(c => c.id),
})

export const mockAdminClubMember = toClubMember(mockAdminMember)
export const mockRegularClubMember = toClubMember(mockRegularMember)
export const mockClubMember3 = toClubMember(mockMember3)
export const mockClubMembers: ClubMember[] = [mockAdminClubMember, mockRegularClubMember, mockClubMember3]

// Mock Clubs
export const mockClub: Club = {
  id: 'club-1',
  name: 'Book Lovers Club',
  discord_channel: 'book-club',
  server_id: 'server-1',
  founded_date: '2024-01-01',
  members: mockClubMembers,
  active_session: mockActiveSession,
  past_sessions: [mockPastSession],
  shame_list: [2, 3],
  join_policy: 'PRIVATE',
  invite_token: null,
}

export const mockClub2: Club = {
  id: 'club-2',
  name: 'Sci-Fi Readers',
  discord_channel: 'sci-fi',
  server_id: 'server-1',
  founded_date: null,
  members: [mockAdminClubMember],
  active_session: null,
  past_sessions: [],
  shame_list: [],
  join_policy: 'PRIVATE',
  invite_token: null,
}

// Mock Servers
export const mockServer: Server = {
  id: 'server-1',
  name: "Blingers' Books",
  clubs: [mockClub, mockClub2],
}

export const mockServer2: Server = {
  id: 'server-2',
  name: 'Another Server',
  clubs: [],
}

// Mock Supabase User
export const mockSupabaseUser = {
  id: 'admin-user-id',
  email: 'admin@example.com',
  user_metadata: {
    full_name: 'Admin User',
    name: 'Admin User',
    avatar_url: 'https://example.com/avatar.jpg',
  },
  app_metadata: {},
  aud: 'authenticated',
  created_at: '2024-01-01T00:00:00Z',
}

export const mockSupabaseRegularUser = {
  id: 'regular-user-id',
  email: 'user@example.com',
  user_metadata: {
    full_name: 'Regular User',
    name: 'Regular User',
  },
  app_metadata: {},
  aud: 'authenticated',
  created_at: '2024-01-15T00:00:00Z',
}

// Attendance
/** `count` people answering `status`, the first one optionally the current member. */
export function makePeople(status: RsvpStatus, count: number, startId = 1, firstIsMe = false): AttendancePerson[] {
  return Array.from({ length: count }, (_, i) => ({
    memberId: startId + i,
    name: `Member ${startId + i}`,
    handle: `@member${startId + i}`,
    avatarPath: null,
    status,
    isMe: firstIsMe && i === 0,
  }))
}

export function makeRoster(my_status: RsvpStatus | null = null): AttendanceRoster {
  return { my_status, responses: [], total_members: 10 }
}
