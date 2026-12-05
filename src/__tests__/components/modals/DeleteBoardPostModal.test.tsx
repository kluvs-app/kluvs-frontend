import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DeleteBoardPostModal from '../../../components/modals/DeleteBoardPostModal'
import { mockBoardPost } from '../../utils/mocks'

const mockInvoke = vi.fn()
vi.mock('../../../supabase', () => ({
  supabase: { functions: { invoke: (...args: any[]) => mockInvoke(...args) } },
  invokeFunction: (...args: any[]) => mockInvoke(...args),
}))

describe('DeleteBoardPostModal', () => {
  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
    postToDelete: mockBoardPost,
    onPostDeleted: vi.fn(),
    onError: vi.fn(),
  }

  beforeEach(() => {
    mockInvoke.mockResolvedValue({ data: null, error: null })
  })

  it('renders nothing without a post', () => {
    render(<DeleteBoardPostModal {...defaultProps} postToDelete={null} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('asks for confirmation', () => {
    render(<DeleteBoardPostModal {...defaultProps} />)
    expect(screen.getByRole('dialog', { name: 'Delete Post' })).toBeInTheDocument()
  })

  it('closes on Cancel without deleting', async () => {
    render(<DeleteBoardPostModal {...defaultProps} />)
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(defaultProps.onClose).toHaveBeenCalled()
    expect(mockInvoke).not.toHaveBeenCalled()
  })

  it('deletes the post, closes, then reports it', async () => {
    render(<DeleteBoardPostModal {...defaultProps} />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete Post' }))
    expect(mockInvoke).toHaveBeenCalledWith('board-post?id=post-1', { method: 'DELETE' })
    await waitFor(() => expect(defaultProps.onPostDeleted).toHaveBeenCalledWith('post-1'))
    expect(defaultProps.onClose).toHaveBeenCalled()
    expect(defaultProps.onError).toHaveBeenCalledWith('')
  })

  it('reports failures through onError and stays open', async () => {
    mockInvoke.mockResolvedValue({ data: null, error: new Error('Not allowed') })
    render(<DeleteBoardPostModal {...defaultProps} />)
    await userEvent.click(screen.getByRole('button', { name: 'Delete Post' }))
    await waitFor(() => expect(defaultProps.onError).toHaveBeenLastCalledWith('Not allowed'))
    expect(defaultProps.onPostDeleted).not.toHaveBeenCalled()
    expect(defaultProps.onClose).not.toHaveBeenCalled()
  })
})
