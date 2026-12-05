import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '../../utils/test-utils'
import EmptyState from '../../../components/ui/EmptyState'

describe('EmptyState', () => {
  it('renders the heading and body', () => {
    render(<EmptyState heading="Nothing shelved yet." body="Search for a book." />)
    expect(screen.getByRole('heading', { name: 'Nothing shelved yet.' })).toBeInTheDocument()
    expect(screen.getByText('Search for a book.')).toBeInTheDocument()
  })

  it('renders the illustration as a decorative image', () => {
    const { container } = render(<EmptyState heading="h" body="b" illustration="empty-shelf" />)
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('src', '/illustrations/empty-shelf.png')
    expect(img).toHaveAttribute('alt', '')
  })

  it('draws the illustration at the inline size for a state inside a section', () => {
    const { container } = render(<EmptyState heading="h" illustration="empty-board" inline />)
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('src', '/illustrations/empty-board.png')
    expect(img).toHaveAttribute('width', '192')
    expect(img?.className).toContain('w-[192px]')
  })

  it('renders text only without an illustration', () => {
    const { container } = render(<EmptyState heading="No matches." body="b" />)
    expect(container.querySelector('img')).toBeNull()
  })

  it('renders without a body', () => {
    const { container } = render(<EmptyState heading="No discussions scheduled yet." />)
    expect(screen.getByRole('heading', { name: 'No discussions scheduled yet.' })).toBeInTheDocument()
    expect(container.querySelector('p')).toBeNull()
  })

  it('uses page padding by default and section padding when compact', () => {
    const { container, rerender } = render(<EmptyState heading="h" />)
    expect(container.firstElementChild?.className).toContain('py-16')
    rerender(<EmptyState heading="h" compact />)
    expect(container.firstElementChild?.className).toContain('py-6')
    expect(container.firstElementChild?.className).not.toContain('py-16')
  })

  it('renders the action', () => {
    const onClick = vi.fn()
    render(<EmptyState heading="h" body="b" action={<button onClick={onClick}>Go</button>} />)
    fireEvent.click(screen.getByRole('button', { name: 'Go' }))
    expect(onClick).toHaveBeenCalled()
  })
})
