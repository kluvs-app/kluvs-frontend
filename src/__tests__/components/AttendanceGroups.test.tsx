import { describe, it, expect, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import AttendanceGroups from '../../components/AttendanceGroups'
import { makePeople } from '../utils/mocks'

vi.mock('../../supabase', () => ({
  invokeFunction: vi.fn(),
  getAvatarUrl: (path: string) => `https://example.com/${path}`,
}))

describe('AttendanceGroups', () => {
  it('groups answers with counts and leaves empty groups out', () => {
    render(<AttendanceGroups people={[...makePeople('yes', 2, 1), ...makePeople('no', 1, 5)]} />)

    expect(screen.getByText('Going · 2')).toBeInTheDocument()
    expect(screen.getByText('Not going · 1')).toBeInTheDocument()
    expect(screen.queryByText(/^Maybe/)).not.toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Going' })).getAllByRole('listitem')).toHaveLength(2)
  })
})
