import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AttendanceColumn from '../../components/AttendanceColumn'
import { makePeople, makeRoster } from '../utils/mocks'

vi.mock('../../supabase', () => ({
  invokeFunction: vi.fn(),
  getAvatarUrl: (path: string) => `https://example.com/${path}`,
}))

const baseProps = { roster: makeRoster(), isPast: false, onChange: vi.fn(), onOpenRoster: vi.fn() }

describe('AttendanceColumn', () => {
  it('lists everyone, grouped, up to 7 answers', () => {
    const people = [...makePeople('yes', 5, 1), ...makePeople('maybe', 2, 10)]
    render(<AttendanceColumn {...baseProps} people={people} />)

    expect(screen.getByText('7')).toBeInTheDocument()
    expect(screen.getByText('Going · 5')).toBeInTheDocument()
    expect(screen.getByText('Maybe · 2')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(7)
    expect(screen.queryByRole('button', { name: /see all/i })).not.toBeInTheDocument()
  })

  it('shows a tally, the first 6 (the member first) and "See all" above 7 answers', async () => {
    const onOpenRoster = vi.fn()
    const people = [
      ...makePeople('yes', 3, 1),
      ...makePeople('maybe', 3, 10),
      ...makePeople('no', 2, 20, true),
    ]
    render(<AttendanceColumn {...baseProps} people={people} onOpenRoster={onOpenRoster} />)

    expect(screen.getByText('3 going')).toBeInTheDocument()
    expect(screen.getByText(/2 not going/)).toBeInTheDocument()
    const rows = screen.getAllByRole('listitem')
    expect(rows).toHaveLength(6)
    expect(rows[0]).toHaveTextContent('Member 20 (you)')
    expect(screen.getByText('+ 2 more')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /see all/i }))
    expect(onOpenRoster).toHaveBeenCalled()
  })

  it('invites the first answer when nobody has answered', () => {
    render(<AttendanceColumn {...baseProps} people={[]} />)

    expect(screen.getByText('Be the first to answer.')).toBeInTheDocument()
    expect(screen.getByText('Are you going?')).toBeInTheDocument()
  })

  it('says nobody answered on a past discussion with no answers', () => {
    render(<AttendanceColumn {...baseProps} people={[]} isPast />)

    expect(screen.getByText('Nobody answered.')).toBeInTheDocument()
    expect(screen.queryByText('Be the first to answer.')).not.toBeInTheDocument()
  })
})
