import { useState } from 'react'
import { invokeFunction } from '../../supabase'
import type { BoardPost } from '../../types'
import KluvsSpinner from '../KluvsSpinner'
import BaseModal from './BaseModal'
import Button from '../ui/Button'

interface DeleteBoardPostModalProps {
  isOpen: boolean
  onClose: () => void
  postToDelete: BoardPost | null
  onPostDeleted: (postId: string) => void
  onError: (error: string) => void
}

export default function DeleteBoardPostModal({
  isOpen,
  onClose,
  postToDelete,
  onPostDeleted,
  onError,
}: DeleteBoardPostModalProps) {
  const [loading, setLoading] = useState(false)

  const handleDelete = async () => {
    if (!postToDelete) return
    try {
      setLoading(true)
      onError('')
      const { error } = await invokeFunction<null>(
        `board-post?id=${encodeURIComponent(postToDelete.id)}`,
        { method: 'DELETE' }
      )
      if (error) throw error
      onClose()
      onPostDeleted(postToDelete.id)
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Failed to delete post')
    } finally {
      setLoading(false)
    }
  }

  if (!postToDelete) return null

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Post"
      titleVariant="danger"
      loading={loading}
      labelId="modal-title-delete-board-post"
      footer={
        <>
          <Button variant="text" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete} disabled={loading}>
            {loading && <KluvsSpinner size={14} color="var(--color-on-primary)" />}
            {loading ? 'Deleting…' : <span>Delete Post</span>}
          </Button>
        </>
      }
    >
      <p className="t-body-m text-[var(--color-text-primary)]">
        Delete this post from the Board? This can’t be undone.
      </p>
    </BaseModal>
  )
}
