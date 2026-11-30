import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AttendanceAnswer from '../../components/AttendanceAnswer'
import { makeRoster } from '../utils/mocks'

describe('AttendanceAnswer', () => {
  it('asks and offers the RSVP control before the discussion', async () => {
    const onChange = vi.fn()
    render(<AttendanceAnswer roster={makeRoster()} isPast={false} onChange={onChange} />)

    expect(screen.getByText('Are you going?')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /rsvp no/i }))
    expect(onChange).toHaveBeenCalledWith('no')
  })

  it('shows the answer as a read-only chip once past', () => {
    render(<AttendanceAnswer roster={makeRoster('maybe')} isPast onChange={vi.fn()} />)

    expect(screen.getByText('You said you’d go')).toBeInTheDocument()
    expect(screen.getByText('Maybe')).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  it('says so when the member did not answer a past discussion', () => {
    render(<AttendanceAnswer roster={makeRoster(null)} isPast onChange={vi.fn()} />)

    expect(screen.getByText('You didn’t answer')).toBeInTheDocument()
    expect(screen.queryByText(/^(Yes|Maybe|No)$/)).not.toBeInTheDocument()
  })
})
