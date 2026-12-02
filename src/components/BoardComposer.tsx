import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { invokeFunction } from '../supabase'
import type { BoardPost, BoardPostCreateRequest, BoardPostUpdateRequest } from '../types'
import { POST_COUNTER_THRESHOLD, POST_MAX_LENGTH } from '../utils/board'
import Avatar from './ui/Avatar'
import Button from './ui/Button'
import Switch from './ui/Switch'
import KluvsSpinner from './KluvsSpinner'
import DiscardPostModal from './modals/DiscardPostModal'

// Inline composer (web) — design-system/docs/posts.md § 4. One card block with a 2px copper
// focus outline holds the avatar and the growing field; under the text, the ⌘/Ctrl + Enter
// hint (while focused) and the counter (last 200 characters); then a bar with the
// "Contains spoilers" Switch and Cancel / Post. Editing a post opens the same block in place
// of the post, with Save instead of Post. ⌘/Ctrl + Enter posts; Esc cancels. Cancelling with
// unsaved text asks first.
interface ComposerAuthor {
  id: number
  name: string
  avatarUrl: string | null
}

interface BoardComposerProps {
  discussionId: string
  author: ComposerAuthor
  /** Edit this post instead of writing a new one. */
  editingPost?: BoardPost
  /** The created (or edited) post, as the server returned it. */
  onPostSaved: (post: BoardPost) => void
  onCancel: () => void
  onError: (error: string) => void
}

const IS_APPLE = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)

export default function BoardComposer({ discussionId, author, editingPost, onPostSaved, onCancel, onError }: BoardComposerProps) {
  const initialText = editingPost?.content ?? ''
  const initialSpoilers = editingPost?.has_spoilers ?? false
  const [text, setText] = useState(initialText)
  const [hasSpoilers, setHasSpoilers] = useState(initialSpoilers)
  const [focused, setFocused] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)
  const fieldRef = useRef<HTMLTextAreaElement>(null)

  const isEditing = !!editingPost
  const length = text.length
  const isOverLimit = length > POST_MAX_LENGTH
  const showCounter = length >= POST_MAX_LENGTH - POST_COUNTER_THRESHOLD
  const hasChanges = isEditing
    ? text !== initialText || hasSpoilers !== initialSpoilers
    : text.trim() !== ''
  const canSubmit = text.trim() !== '' && !isOverLimit && !submitting && (!isEditing || hasChanges)

  // Opening the composer puts the cursor in the field (at the end when editing).
  useEffect(() => {
    const el = fieldRef.current
    if (!el) return
    el.focus()
    el.setSelectionRange(el.value.length, el.value.length)
  }, [])

  // The field grows with the text.
  useLayoutEffect(() => {
    const el = fieldRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [text])

  const handleSubmit = async () => {
    if (!canSubmit) return
    const content = text.trim()
    try {
      setSubmitting(true)
      onError('')
      const { data, error } = editingPost
        ? await invokeFunction<BoardPost>('board-post', {
            method: 'PUT',
            body: { id: editingPost.id, content, has_spoilers: hasSpoilers } satisfies BoardPostUpdateRequest,
          })
        : await invokeFunction<BoardPost>('board-post', {
            method: 'POST',
            body: { discussion_id: discussionId, content, has_spoilers: hasSpoilers } satisfies BoardPostCreateRequest,
          })
      if (error) throw error
      if (!data) throw new Error(isEditing ? 'Failed to save post' : 'Failed to post')
      onPostSaved(data)
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : isEditing ? 'Failed to save post' : 'Failed to post')
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancel = () => {
    if (submitting) return
    if (hasChanges) setConfirmingDiscard(true)
    else onCancel()
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (confirmingDiscard) return
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleSubmit()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      handleCancel()
    }
  }

  const actionLabel = isEditing ? 'Save' : 'Post'

  return (
    <>
      <div
        onKeyDown={handleKeyDown}
        className={[
          'rounded-card border bg-[var(--color-bg-raised)] -outline-offset-1 focus-within:outline focus-within:outline-2 transition-colors duration-[120ms]',
          isOverLimit ? 'border-danger outline-danger' : 'border-[var(--color-divider)] outline-primary',
        ].join(' ')}
      >
        <div className="flex gap-3 px-4 pt-3">
          <Avatar name={author.name} userId={String(author.id)} imageUrl={author.avatarUrl} isOwn size="md" className="mt-0.5" />
          <textarea
            ref={fieldRef}
            value={text}
            onChange={e => setText(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            aria-label={isEditing ? 'Edit post' : 'New post'}
            aria-invalid={isOverLimit}
            placeholder="Share a thought about this discussion…"
            rows={3}
            className="t-body-m flex-1 min-w-0 bg-transparent resize-none overflow-hidden text-[var(--color-text-primary)] placeholder-[var(--color-text-placeholder)] focus:outline-none"
          />
        </div>
        <div className="flex items-center justify-between gap-3 px-4 pb-2 min-h-6">
          <p className="t-fine-print flex items-center gap-1" aria-hidden={!focused}>
            {focused && (
              <>
                <kbd className="t-fine-print px-1 rounded-sm border border-[var(--color-divider)]">{IS_APPLE ? '⌘' : 'Ctrl'}</kbd>
                <span>+</span>
                <kbd className="t-fine-print px-1 rounded-sm border border-[var(--color-divider)]">Enter</kbd>
                <span>to {actionLabel.toLowerCase()}</span>
              </>
            )}
          </p>
          {showCounter && (
            <p className={`t-fine-print ${isOverLimit ? 'text-danger' : ''}`} aria-live="polite">
              {length.toLocaleString()} / {POST_MAX_LENGTH.toLocaleString()}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-t border-[var(--color-divider)]">
          <Switch checked={hasSpoilers} onChange={setHasSpoilers} label="Contains spoilers" disabled={submitting} />
          <div className="flex items-center gap-2 ml-auto">
            <Button variant="text" onClick={handleCancel} disabled={submitting}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmit} disabled={!canSubmit}>
              {submitting && <KluvsSpinner size={14} color="var(--color-on-primary)" />}
              {submitting ? (isEditing ? 'Saving…' : 'Posting…') : actionLabel}
            </Button>
          </div>
        </div>
      </div>
      <DiscardPostModal
        isOpen={confirmingDiscard}
        onClose={() => {
          setConfirmingDiscard(false)
          fieldRef.current?.focus()
        }}
        onPostDiscarded={onCancel}
      />
    </>
  )
}
