import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DiscussionBoard from '../../components/DiscussionBoard'
import { mockAdminMember, mockBoardPost, mockReadyEntry } from '../utils/mocks'

vi.mock('../../supabase', () => ({
  invokeFunction: vi.fn(),
  getAvatarUrl: (path: string) => `https://example.com/${path}`,
}))

const baseProps = {
  discussionId: 'discussion-1',
  currentMember: mockAdminMember,
  posts: [mockBoardPost, mockReadyEntry],
  loading: false,
  error: null,
  isNoConnection: false,
  onRetry: vi.fn(),
  hasMore: false,
  loadingMore: false,
  loadMoreError: false,
  onLoadMore: vi.fn(),
  myReady: false,
  readyBusy: false,
  onReadyChange: vi.fn(),
  isPast: false,
  canModerate: false,
  onPostCreated: vi.fn(),
  onPostSaved: vi.fn(),
  onPostDeleted: vi.fn(),
  onError: vi.fn(),
}

describe('DiscussionBoard', () => {
  it('shows only a spinner while loading', () => {
    render(<DiscussionBoard {...baseProps} loading />)
    expect(screen.getByRole('img', { name: 'Loading' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /share a thought/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Board' })).not.toBeInTheDocument()
  })

  it('shows the error with Retry and hides the composer and Ready row', async () => {
    const onRetry = vi.fn()
    render(<DiscussionBoard {...baseProps} error="Board is down" onRetry={onRetry} />)
    expect(screen.getByText('Board is down')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /share a thought/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /i’m ready/i })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('shows the empty Board at the inline illustration size', () => {
    const { container } = render(<DiscussionBoard {...baseProps} posts={[]} />)
    expect(screen.getByText('Start the conversation.')).toBeInTheDocument()
    expect(screen.getByText('Nobody has posted yet.')).toBeInTheDocument()
    const illustration = container.querySelector('img[src="/illustrations/empty-board.png"]')
    expect(illustration).toHaveAttribute('width', '192')
  })

  it('opens the inline composer from the trigger', async () => {
    render(<DiscussionBoard {...baseProps} />)
    await userEvent.click(screen.getByRole('button', { name: /share a thought/i }))
    expect(screen.getByRole('textbox', { name: 'New post' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /share a thought/i })).not.toBeInTheDocument()
  })

  it('reports the Ready toggle', async () => {
    const onReadyChange = vi.fn()
    render(<DiscussionBoard {...baseProps} onReadyChange={onReadyChange} />)
    await userEvent.click(screen.getByRole('button', { name: /i’m ready/i }))
    expect(onReadyChange).toHaveBeenCalledWith(true)
  })

  it('reveals a spoiler for this reader only, in memory', async () => {
    const spoiler = { ...mockBoardPost, id: 'spoiler-1', has_spoilers: true, content: 'Secret ending' }
    const { unmount } = render(<DiscussionBoard {...baseProps} posts={[spoiler]} />)
    await userEvent.click(screen.getByRole('button', { name: /contains spoilers/i }))
    expect(screen.getByText('Secret ending')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Hide' }))
    expect(screen.queryByText('Secret ending')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /contains spoilers/i }))
    unmount()
    render(<DiscussionBoard {...baseProps} posts={[spoiler]} />)
    expect(screen.queryByText('Secret ending')).not.toBeInTheDocument()
  })

  it('offers Retry when the next page failed', async () => {
    const onLoadMore = vi.fn()
    render(<DiscussionBoard {...baseProps} hasMore loadMoreError onLoadMore={onLoadMore} />)
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(onLoadMore).toHaveBeenCalled()
  })
})
