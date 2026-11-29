import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AttendanceControl from '../../components/AttendanceControl'
import type { AttendanceRoster } from '../../types'

const roster = (my_status: AttendanceRoster['my_status']): AttendanceRoster => ({
  my_status,
  responses: my_status ? [{ member_id: 1, name: 'Admin User', status: my_status }] : [],
  total_members: 3,
})

describe('AttendanceControl', () => {
  it('renders the three answers, none pressed when unanswered', () => {
    render(<AttendanceControl roster={roster(null)} onChange={vi.fn()} />)

    for (const name of [/rsvp yes/i, /rsvp maybe/i, /rsvp no/i]) {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false')
    }
  })

  it('marks the current answer as pressed', () => {
    render(<AttendanceControl roster={roster('maybe')} onChange={vi.fn()} />)

    expect(screen.getByRole('button', { name: /rsvp maybe/i })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /rsvp yes/i })).toHaveAttribute('aria-pressed', 'false')
  })

  it('reports a new answer', async () => {
    const onChange = vi.fn()
    render(<AttendanceControl roster={roster('no')} onChange={onChange} />)

    await userEvent.click(screen.getByRole('button', { name: /rsvp yes/i }))

    expect(onChange).toHaveBeenCalledWith('yes')
  })

  it('reports null when the current answer is selected again', async () => {
    const onChange = vi.fn()
    render(<AttendanceControl roster={roster('yes')} onChange={onChange} />)

    await userEvent.click(screen.getByRole('button', { name: /rsvp yes/i }))

    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('makes no calls of its own', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render(<AttendanceControl roster={roster(null)} onChange={vi.fn()} />)

    await userEvent.click(screen.getByRole('button', { name: /rsvp maybe/i }))

    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })

  it('disables every answer when disabled', async () => {
    const onChange = vi.fn()
    render(<AttendanceControl roster={roster(null)} onChange={onChange} disabled />)

    const yes = screen.getByRole('button', { name: /rsvp yes/i })
    expect(yes).toBeDisabled()
    await userEvent.click(yes)
    expect(onChange).not.toHaveBeenCalled()
  })
})
