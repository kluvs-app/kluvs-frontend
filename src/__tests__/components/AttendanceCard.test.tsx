import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AttendanceCard from '../../components/AttendanceCard'
import { makePeople, makeRoster } from '../utils/mocks'

vi.mock('../../supabase', () => ({
  invokeFunction: vi.fn(),
  getAvatarUrl: (path: string) => `https://example.com/${path}`,
}))

const baseProps = {
  roster: makeRoster(),
  currentMemberId: 1,
  isPast: false,
  onChange: vi.fn(),
  onOpenRoster: vi.fn(),
}

describe('AttendanceCard', () => {
  it('asks for an answer and opens the roster from the second row', async () => {
    const onOpenRoster = vi.fn()
    render(<AttendanceCard {...baseProps} people={makePeople('yes', 3)} onOpenRoster={onOpenRoster} />)

    expect(screen.getByText('Are you going?')).toBeInTheDocument()
    expect(screen.getByText('3 going')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /see everyone's answers/i }))
    expect(onOpenRoster).toHaveBeenCalled()
  })

  it('invites the first answer when nobody has answered', () => {
    render(<AttendanceCard {...baseProps} people={[]} />)

    expect(screen.getByText('Be the first to answer.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /see everyone's answers/i })).not.toBeInTheDocument()
  })

  it('says nobody answered on a past discussion with no answers', () => {
    render(<AttendanceCard {...baseProps} people={[]} isPast />)

    expect(screen.getByText('Nobody answered.')).toBeInTheDocument()
    expect(screen.queryByText('Be the first to answer.')).not.toBeInTheDocument()
  })

  it('reports RSVP changes', async () => {
    const onChange = vi.fn()
    render(<AttendanceCard {...baseProps} people={[]} onChange={onChange} />)

    await userEvent.click(screen.getByRole('button', { name: /rsvp maybe/i }))
    expect(onChange).toHaveBeenCalledWith('maybe')
  })
})
