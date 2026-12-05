import { describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DiscussionBoard from '../../components/DiscussionBoard'
import { invokeFunction } from '../../supabase'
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

  describe('draft', () => {
    const ownPost = { ...mockBoardPost, id: 'own-1', content: 'My earlier post', author: { ...mockBoardPost.author, member_id: mockAdminMember.id } }

    const writeDraft = async (text: string) => {
      await userEvent.click(screen.getByRole('button', { name: /share a thought/i }))
      await userEvent.type(screen.getByRole('textbox', { name: 'New post' }), text)
      await userEvent.click(screen.getByRole('switch', { name: 'Contains spoilers' }))
      await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    }

    it('keeps the text and spoiler switch when closed, and restores them on reopen', async () => {
      render(<DiscussionBoard {...baseProps} />)
      await writeDraft('Half a thought')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: /Half a thought/ }))
      expect(screen.getByRole('textbox', { name: 'New post' })).toHaveValue('Half a thought')
      expect(screen.getByRole('switch', { name: 'Contains spoilers' })).toHaveAttribute('aria-checked', 'true')
    })

    it('shows the start of the draft on the trigger, on one truncated line', async () => {
      render(<DiscussionBoard {...baseProps} />)
      await writeDraft('First line{Enter}second line')
      const trigger = screen.getByRole('button', { name: /first line/i })
      expect(within(trigger).getByText(/first line/i)).toHaveClass('truncate')
      expect(screen.queryByText('Share a thought about this discussion…')).not.toBeInTheDocument()
    })

    it('shows the placeholder again once the draft text is cleared', async () => {
      render(<DiscussionBoard {...baseProps} />)
      await writeDraft('Gone soon')
      await userEvent.click(screen.getByRole('button', { name: /Gone soon/ }))
      await userEvent.clear(screen.getByRole('textbox', { name: 'New post' }))
      await userEvent.keyboard('{Escape}')
      expect(screen.getByRole('button', { name: /share a thought/i })).toBeInTheDocument()
    })

    it('clears the draft when the post is created', async () => {
      const created = { ...ownPost, id: 'new-1', content: 'Posted now' }
      vi.mocked(invokeFunction).mockResolvedValue({ data: created, error: null } as any)
      const onPostCreated = vi.fn()
      render(<DiscussionBoard {...baseProps} onPostCreated={onPostCreated} />)
      await writeDraft('Posted now')
      await userEvent.click(screen.getByRole('button', { name: /Posted now/ }))
      await userEvent.click(screen.getByRole('button', { name: 'Post' }))
      await waitFor(() => expect(onPostCreated).toHaveBeenCalledWith(created))

      await userEvent.click(screen.getByRole('button', { name: /share a thought/i }))
      expect(screen.getByRole('textbox', { name: 'New post' })).toHaveValue('')
      expect(screen.getByRole('switch', { name: 'Contains spoilers' })).toHaveAttribute('aria-checked', 'false')
    })

    it('leaves the draft alone while editing a post', async () => {
      render(<DiscussionBoard {...baseProps} posts={[ownPost]} />)
      await writeDraft('Keep me')

      await userEvent.click(screen.getByRole('button', { name: 'Post options' }))
      await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
      const field = screen.getByRole('textbox', { name: 'Edit post' })
      expect(field).toHaveValue('My earlier post')
      await userEvent.type(field, ' edited')
      await userEvent.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.getByText('My earlier post')).toBeInTheDocument()

      await userEvent.click(screen.getByRole('button', { name: /Keep me/ }))
      expect(screen.getByRole('textbox', { name: 'New post' })).toHaveValue('Keep me')
    })
  })

  describe('entry motion', () => {
    const newPost = { ...mockBoardPost, id: 'post-new', content: 'Fresh post' }
    const olderPost = { ...mockBoardPost, id: 'post-old', content: 'Older post' }
    const entryFor = (text: string) => screen.getByText(text).closest('li')

    it('does not animate the first load', () => {
      render(<DiscussionBoard {...baseProps} />)
      for (const item of screen.getAllByRole('listitem')) expect(item).not.toHaveClass('board-entry-enter')
    })

    it('animates an entry added at the top', () => {
      const { rerender } = render(<DiscussionBoard {...baseProps} />)
      rerender(<DiscussionBoard {...baseProps} posts={[newPost, mockBoardPost, mockReadyEntry]} />)
      expect(entryFor('Fresh post')).toHaveClass('board-entry-enter')
      expect(entryFor('Loved the opening chapter.')).not.toHaveClass('board-entry-enter')
    })

    it('animates the first entry on an empty Board', () => {
      const { rerender } = render(<DiscussionBoard {...baseProps} posts={[]} />)
      rerender(<DiscussionBoard {...baseProps} posts={[newPost]} />)
      expect(entryFor('Fresh post')).toHaveClass('board-entry-enter')
    })

    it('does not animate an appended page', () => {
      const { rerender } = render(<DiscussionBoard {...baseProps} />)
      rerender(<DiscussionBoard {...baseProps} posts={[mockBoardPost, mockReadyEntry, olderPost]} />)
      expect(entryFor('Older post')).not.toHaveClass('board-entry-enter')
    })

    it('does not animate a refetch', () => {
      const { rerender } = render(<DiscussionBoard {...baseProps} />)
      rerender(<DiscussionBoard {...baseProps} loading />)
      rerender(<DiscussionBoard {...baseProps} posts={[newPost, mockBoardPost]} />)
      expect(entryFor('Fresh post')).not.toHaveClass('board-entry-enter')
    })

    it('animates a removed entry out, then drops it from the list', async () => {
      const { rerender } = render(<DiscussionBoard {...baseProps} posts={[newPost, mockBoardPost]} />)
      rerender(<DiscussionBoard {...baseProps} posts={[mockBoardPost]} />)
      const leaving = entryFor('Fresh post')
      expect(leaving).toHaveClass('board-entry-leave')
      expect(leaving).toHaveAttribute('aria-hidden', 'true')
      await waitFor(() => expect(screen.queryByText('Fresh post')).not.toBeInTheDocument())
      expect(screen.getAllByRole('listitem')).toHaveLength(1)
    })

    it('shows the empty Board once the last entry has left', async () => {
      const { rerender } = render(<DiscussionBoard {...baseProps} posts={[newPost]} />)
      rerender(<DiscussionBoard {...baseProps} posts={[]} />)
      expect(screen.getByText('Fresh post')).toBeInTheDocument()
      await waitFor(() => expect(screen.getByText('Start the conversation.')).toBeInTheDocument())
    })

    it('removes entries at once under reduced motion', () => {
      const matchMedia = vi.mocked(window.matchMedia)
      const original = matchMedia.getMockImplementation()
      matchMedia.mockImplementation(query => ({ ...original!(query), matches: query.includes('reduce') }))
      try {
        const { rerender } = render(<DiscussionBoard {...baseProps} posts={[newPost, mockBoardPost]} />)
        rerender(<DiscussionBoard {...baseProps} posts={[mockBoardPost]} />)
        expect(screen.queryByText('Fresh post')).not.toBeInTheDocument()
      } finally {
        matchMedia.mockImplementation(original!)
      }
    })
  })
})
