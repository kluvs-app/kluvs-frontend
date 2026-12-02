import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import BoardComposer from '../../components/BoardComposer'
import { mockBoardPost } from '../utils/mocks'

vi.mock('../../supabase', () => {
  const mockClient = { functions: { invoke: vi.fn() } }
  return {
    supabase: mockClient,
    invokeFunction: (...args: any[]) => mockClient.functions.invoke(...args),
  }
})

const author = { id: 1, name: 'Admin User', avatarUrl: null }
const ownPost = { ...mockBoardPost, author: { ...mockBoardPost.author, member_id: 1 }, content: 'Original text' }

let mockInvoke: any

const setup = (props: Partial<React.ComponentProps<typeof BoardComposer>> = {}) => {
  const handlers = { onPostSaved: vi.fn(), onClose: vi.fn(), onError: vi.fn() }
  const user = userEvent.setup()
  render(<BoardComposer discussionId="discussion-1" author={author} {...handlers} {...props} />)
  return { user, ...handlers }
}

beforeEach(async () => {
  const mod = await import('../../supabase')
  mockInvoke = (mod.supabase as any).functions.invoke
  mockInvoke.mockReset()
  mockInvoke.mockImplementation((_: string, options: any) =>
    Promise.resolve({ data: { ...mockBoardPost, id: 'new', content: options.body.content }, error: null })
  )
})

describe('BoardComposer', () => {
  it('focuses the field when it opens', () => {
    setup()
    expect(screen.getByRole('textbox', { name: 'New post' })).toHaveFocus()
  })

  describe('validation', () => {
    it('disables Post while the field is empty or only whitespace', async () => {
      const { user } = setup()
      expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled()
      await user.type(screen.getByRole('textbox'), '   ')
      expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled()
      await user.type(screen.getByRole('textbox'), 'hi')
      expect(screen.getByRole('button', { name: 'Post' })).toBeEnabled()
    })

    it('shows the counter only within the last 200 characters', async () => {
      const { user } = setup()
      await user.click(screen.getByRole('textbox'))
      await user.paste('a'.repeat(1799))
      expect(screen.queryByText(/\/ 2,000/)).not.toBeInTheDocument()
      await user.type(screen.getByRole('textbox'), 'a')
      expect(screen.getByText('1,800 / 2,000')).toBeInTheDocument()
    })

    it('disables Post past 2,000 characters and keeps the extra text', async () => {
      const { user } = setup()
      await user.click(screen.getByRole('textbox'))
      await user.paste('a'.repeat(2000))
      expect(screen.getByRole('button', { name: 'Post' })).toBeEnabled()
      await user.type(screen.getByRole('textbox'), 'b')
      expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled()
      expect(screen.getByRole('textbox')).toHaveValue('a'.repeat(2000) + 'b')
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByText('2,001 / 2,000')).toHaveClass('text-danger')
    })

    it('counts UTF-16 units like the spec', async () => {
      const { user } = setup()
      await user.click(screen.getByRole('textbox'))
      // 1,000 emoji = 2,000 UTF-16 units: at the limit, not over it
      await user.paste('😀'.repeat(1000))
      expect(screen.getByText('2,000 / 2,000')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Post' })).toBeEnabled()
    })
  })

  describe('posting', () => {
    it('posts the trimmed text with the spoiler flag and reports the new post', async () => {
      const { user, onPostSaved } = setup()
      await user.type(screen.getByRole('textbox'), '  Big twist  ')
      await user.click(screen.getByRole('switch', { name: 'Contains spoilers' }))
      await user.click(screen.getByRole('button', { name: 'Post' }))

      expect(mockInvoke).toHaveBeenCalledWith('board-post', expect.objectContaining({
        method: 'POST',
        body: { discussion_id: 'discussion-1', content: 'Big twist', has_spoilers: true },
      }))
      await waitFor(() => expect(onPostSaved).toHaveBeenCalledWith(expect.objectContaining({ id: 'new', content: 'Big twist' })))
    })

    it('posts with ⌘ + Enter and Ctrl + Enter', async () => {
      const { user, onPostSaved } = setup()
      await user.type(screen.getByRole('textbox'), 'Hello')
      await user.keyboard('{Meta>}{Enter}{/Meta}')
      await waitFor(() => expect(onPostSaved).toHaveBeenCalledTimes(1))
      await user.keyboard('{Control>}{Enter}{/Control}')
      await waitFor(() => expect(onPostSaved).toHaveBeenCalledTimes(2))
    })

    it('does not post with the shortcut while invalid', async () => {
      const { user } = setup()
      await user.keyboard('{Meta>}{Enter}{/Meta}')
      expect(mockInvoke).not.toHaveBeenCalled()
    })

    it('shows the shortcut hint while the field has focus', async () => {
      const { user } = setup()
      expect(screen.getByText('Enter')).toBeInTheDocument()
      expect(screen.getByText('to post')).toBeInTheDocument()
      await user.click(screen.getByRole('switch'))
      expect(screen.queryByText('to post')).not.toBeInTheDocument()
    })

    it('reports failures through onError and stays open', async () => {
      mockInvoke.mockResolvedValue({ data: null, error: new Error('Post failed') })
      const { user, onError, onPostSaved } = setup()
      await user.type(screen.getByRole('textbox'), 'Hello')
      await user.click(screen.getByRole('button', { name: 'Post' }))
      await waitFor(() => expect(onError).toHaveBeenLastCalledWith('Post failed'))
      expect(onPostSaved).not.toHaveBeenCalled()
      expect(screen.getByRole('textbox')).toHaveValue('Hello')
    })
  })

  describe('closing', () => {
    it('closes without asking and hands back the draft (Close or Esc)', async () => {
      const { user, onClose } = setup()
      await user.type(screen.getByRole('textbox'), 'Draft')
      await user.click(screen.getByRole('switch', { name: 'Contains spoilers' }))
      await user.click(screen.getByRole('button', { name: 'Close' }))
      expect(onClose).toHaveBeenLastCalledWith({ text: 'Draft', hasSpoilers: true })
      await user.click(screen.getByRole('textbox'))
      await user.keyboard('{Escape}')
      expect(onClose).toHaveBeenCalledTimes(2)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('opens with a kept draft', () => {
      setup({ draft: { text: 'Half a thought', hasSpoilers: true } })
      expect(screen.getByRole('textbox', { name: 'New post' })).toHaveValue('Half a thought')
      expect(screen.getByRole('switch', { name: 'Contains spoilers' })).toHaveAttribute('aria-checked', 'true')
      expect(screen.getByRole('button', { name: 'Post' })).toBeEnabled()
    })
  })

  describe('editing', () => {
    it('opens with the post’s text and saves with PUT', async () => {
      mockInvoke.mockResolvedValue({ data: { ...ownPost, content: 'Original text, revised' }, error: null })
      const { user, onPostSaved } = setup({ editingPost: ownPost })
      const field = screen.getByRole('textbox', { name: 'Edit post' })
      expect(field).toHaveValue('Original text')
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()

      await user.type(field, ', revised')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(mockInvoke).toHaveBeenCalledWith('board-post', expect.objectContaining({
        method: 'PUT',
        body: { id: ownPost.id, content: 'Original text, revised', has_spoilers: false },
      }))
      await waitFor(() => expect(onPostSaved).toHaveBeenCalled())
    })

    it('closes a changed edit without asking, ignoring any draft', async () => {
      const { user, onClose } = setup({ editingPost: ownPost, draft: { text: 'New-post draft', hasSpoilers: true } })
      expect(screen.getByRole('textbox', { name: 'Edit post' })).toHaveValue('Original text')
      await user.type(screen.getByRole('textbox'), ' changed')
      await user.keyboard('{Escape}')
      expect(onClose).toHaveBeenCalled()
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })
})
