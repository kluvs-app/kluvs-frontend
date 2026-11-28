import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '../../utils/test-utils'
import ErrorState from '../../../components/ui/ErrorState'

describe('ErrorState', () => {
  it('shows the message under a generic heading', () => {
    render(<ErrorState message="Could not load shelves." />)
    expect(screen.getByRole('heading', { name: 'Something went wrong.' })).toBeInTheDocument()
    expect(screen.getByText('Could not load shelves.')).toBeInTheDocument()
  })

  it('uses the error illustration by default', () => {
    const { container } = render(<ErrorState message="m" />)
    expect(container.querySelector('img')).toHaveAttribute('src', '/illustrations/error.png')
  })

  it('uses the connection-error illustration when offline', () => {
    const { container } = render(<ErrorState message="m" isNoConnection />)
    expect(container.querySelector('img')).toHaveAttribute('src', '/illustrations/connection-error.png')
  })

  it('calls onRetry from the Retry button', () => {
    const onRetry = vi.fn()
    render(<ErrorState message="m" onRetry={onRetry} />)
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('has no Retry button without onRetry', () => {
    render(<ErrorState message="m" />)
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
  })
})
