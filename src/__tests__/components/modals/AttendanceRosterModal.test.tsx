import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AttendanceRosterModal from '../../../components/modals/AttendanceRosterModal'
import { makePeople } from '../../utils/mocks'

vi.mock('../../../supabase', () => ({
  invokeFunction: vi.fn(),
  getAvatarUrl: (path: string) => `https://example.com/${path}`,
}))

const people = [...makePeople('yes', 2, 1, true), ...makePeople('maybe', 1, 5)]

describe('AttendanceRosterModal', () => {
  it('renders nothing when closed', () => {
    render(<AttendanceRosterModal isOpen={false} onClose={vi.fn()} people={people} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('titles with everyone who answered and lists the groups', () => {
    render(<AttendanceRosterModal isOpen onClose={vi.fn()} people={people} />)

    expect(screen.getByRole('dialog', { name: 'Attendance · 3' })).toBeInTheDocument()
    expect(screen.getByText('Going · 2')).toBeInTheDocument()
    expect(screen.getByText('Maybe · 1')).toBeInTheDocument()
    expect(screen.getByText('(you)')).toBeInTheDocument()
  })

  it('closes with the close button', async () => {
    const onClose = vi.fn()
    render(<AttendanceRosterModal isOpen onClose={onClose} people={people} />)

    await userEvent.click(screen.getByRole('button', { name: /close/i }))
    expect(onClose).toHaveBeenCalled()
  })
})
