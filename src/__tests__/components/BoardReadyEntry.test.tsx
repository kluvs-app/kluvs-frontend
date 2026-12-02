import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import BoardReadyEntry from '../../components/BoardReadyEntry'
import { mockReadyEntry } from '../utils/mocks'

vi.mock('../../supabase', () => ({
  getAvatarUrl: (path: string) => `https://example.com/${path}`,
}))

describe('BoardReadyEntry', () => {
  it('names the member by first name', () => {
    const { container } = render(<BoardReadyEntry entry={mockReadyEntry} isOwn={false} isPast={false} />)
    expect(container).toHaveTextContent('Jane is ready for this discussion')
    expect(screen.getByLabelText('Ready')).toBeInTheDocument()
    expect(container.querySelector('time')).toHaveAttribute('datetime', mockReadyEntry.created_at)
  })

  it('says "You are ready" for the member’s own entry', () => {
    const { container } = render(<BoardReadyEntry entry={mockReadyEntry} isOwn isPast={false} />)
    expect(container).toHaveTextContent('You are ready for this discussion')
  })

  it('switches to the past tense once the discussion has happened', () => {
    const { container, rerender } = render(<BoardReadyEntry entry={mockReadyEntry} isOwn={false} isPast />)
    expect(container).toHaveTextContent('Jane was ready for this discussion')
    rerender(<BoardReadyEntry entry={mockReadyEntry} isOwn isPast />)
    expect(container).toHaveTextContent('You were ready for this discussion')
  })

  it('has no overflow menu', () => {
    render(<BoardReadyEntry entry={mockReadyEntry} isOwn isPast={false} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
