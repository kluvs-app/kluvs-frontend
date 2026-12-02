import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BoardPost from '../../components/BoardPost'
import { mockBoardPost } from '../utils/mocks'

vi.mock('../../supabase', () => ({
  getAvatarUrl: (path: string) => `https://example.com/${path}`,
}))

const baseProps = {
  post: mockBoardPost,
  isOwn: false,
  canModerate: false,
  revealed: false,
  expanded: false,
  onReveal: vi.fn(),
  onHide: vi.fn(),
  onExpand: vi.fn(),
  onEdit: vi.fn(),
  onDelete: vi.fn(),
}

describe('BoardPost', () => {
  afterEach(() => vi.restoreAllMocks())

  it('shows the author, handle, time and body', () => {
    render(<BoardPost {...baseProps} />)
    expect(screen.getByText('Jane Smith')).toBeInTheDocument()
    expect(screen.getByText(/@jane_smith ·/)).toBeInTheDocument()
    expect(screen.getByText('Loved the opening chapter.')).toBeInTheDocument()
    expect(screen.queryByText(/edited/)).not.toBeInTheDocument()
  })

  it('marks edited posts', () => {
    render(<BoardPost {...baseProps} post={{ ...mockBoardPost, edited_at: '2024-06-11T12:00:00Z' }} />)
    expect(screen.getByText(/· edited/)).toBeInTheDocument()
  })

  describe('overflow', () => {
    it('has none on someone else’s post for a member', () => {
      render(<BoardPost {...baseProps} />)
      expect(screen.queryByRole('button', { name: 'Post options' })).not.toBeInTheDocument()
    })

    it('offers Edit and Delete on your own post', async () => {
      const onEdit = vi.fn()
      const onDelete = vi.fn()
      render(<BoardPost {...baseProps} isOwn onEdit={onEdit} onDelete={onDelete} />)
      await userEvent.click(screen.getByRole('button', { name: 'Post options' }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      expect(onEdit).toHaveBeenCalled()
      await userEvent.click(screen.getByRole('button', { name: 'Post options' }))
      await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
      expect(onDelete).toHaveBeenCalled()
    })

    it('offers only Delete on someone else’s post for owners and admins', async () => {
      render(<BoardPost {...baseProps} canModerate />)
      await userEvent.click(screen.getByRole('button', { name: 'Post options' }))
      expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    })
  })

  describe('spoilers', () => {
    const spoiler = { ...mockBoardPost, has_spoilers: true }

    it('covers the body until the reader reveals it', async () => {
      const onReveal = vi.fn()
      render(<BoardPost {...baseProps} post={spoiler} onReveal={onReveal} />)
      expect(screen.getByText('Jane Smith')).toBeInTheDocument()
      expect(screen.queryByText('Loved the opening chapter.')).not.toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: /contains spoilers/i }))
      expect(onReveal).toHaveBeenCalled()
    })

    it('shows the body with Hide once revealed', async () => {
      const onHide = vi.fn()
      render(<BoardPost {...baseProps} post={spoiler} revealed onHide={onHide} />)
      expect(screen.getByText('Loved the opening chapter.')).toBeInTheDocument()
      await userEvent.click(screen.getByRole('button', { name: 'Hide' }))
      expect(onHide).toHaveBeenCalled()
    })
  })

  describe('long posts', () => {
    const mockOverflow = (overflowing: boolean) => {
      vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(overflowing ? 240 : 120)
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(120)
    }

    it('clamps at 6 lines with Read more when the text is cut', async () => {
      mockOverflow(true)
      const onExpand = vi.fn()
      render(<BoardPost {...baseProps} onExpand={onExpand} />)
      expect(screen.getByText('Loved the opening chapter.')).toHaveClass('line-clamp-6')
      await userEvent.click(screen.getByRole('button', { name: 'Read more' }))
      expect(onExpand).toHaveBeenCalled()
    })

    it('has no Read more when the text fits', () => {
      mockOverflow(false)
      render(<BoardPost {...baseProps} />)
      expect(screen.queryByRole('button', { name: 'Read more' })).not.toBeInTheDocument()
    })

    it('shows the whole text without Read more once expanded', () => {
      mockOverflow(true)
      render(<BoardPost {...baseProps} expanded />)
      expect(screen.getByText('Loved the opening chapter.')).not.toHaveClass('line-clamp-6')
      expect(screen.queryByRole('button', { name: 'Read more' })).not.toBeInTheDocument()
    })
  })
})
