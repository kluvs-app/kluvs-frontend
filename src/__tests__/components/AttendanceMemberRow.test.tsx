import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import AttendanceMemberRow from '../../components/AttendanceMemberRow'
import { makePeople } from '../utils/mocks'

vi.mock('../../supabase', () => ({
  invokeFunction: vi.fn(),
  getAvatarUrl: (path: string) => `https://example.com/${path}`,
}))

describe('AttendanceMemberRow', () => {
  it('shows name and handle', () => {
    const [person] = makePeople('yes', 1, 7)
    render(<ul><AttendanceMemberRow person={person} /></ul>)

    expect(screen.getByText('Member 7')).toBeInTheDocument()
    expect(screen.getByText('@member7')).toBeInTheDocument()
    expect(screen.queryByText('(you)')).not.toBeInTheDocument()
  })

  it('marks the current member and shows their avatar', () => {
    const [person] = makePeople('yes', 1, 7, true)
    render(<ul><AttendanceMemberRow person={{ ...person, avatarPath: 'avatars/7.jpg' }} /></ul>)

    expect(screen.getByText('(you)')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Member 7' })).toHaveAttribute('src', 'https://example.com/avatars/7.jpg')
  })
})
