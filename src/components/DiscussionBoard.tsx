import { useEffect, useRef, useState } from 'react'
import type { BoardPost as BoardPostEntry, Member } from '../types'
import { getAvatarUrl } from '../supabase'
import KluvsSpinner from './KluvsSpinner'
import Avatar from './ui/Avatar'
import Button from './ui/Button'
import EmptyState from './ui/EmptyState'
import ErrorState from './ui/ErrorState'
import TogglePill from './ui/TogglePill'
import BoardComposer from './BoardComposer'
import BoardPost from './BoardPost'
import BoardReadyEntry from './BoardReadyEntry'
import DeleteBoardPostModal from './modals/DeleteBoardPostModal'

// The Board tab of a Discussion — design-system/docs/screens/discussion.md § Phase 2 and
// docs/posts.md. Top to bottom: the composer trigger (opens the inline composer), the Ready row
// (upcoming discussions only), then the feed, newest first, with a divider between entries.
// While the feed loads, or after it fails, only the spinner / error shows: the composer and the
// Ready row act on the feed, so they wait for it. Revealed spoilers and expanded posts are kept
// in memory only, never persisted.
interface DiscussionBoardProps {
  discussionId: string
  currentMember: Member | null
  posts: BoardPostEntry[]
  loading: boolean
  error: string | null
  isNoConnection: boolean
  onRetry: () => void
  hasMore: boolean
  loadingMore: boolean
  loadMoreError: boolean
  onLoadMore: () => void
  myReady: boolean
  readyBusy: boolean
  onReadyChange: (ready: boolean) => void
  isPast: boolean
  /** Owners and admins may delete other members' posts. */
  canModerate: boolean
  onPostCreated: (post: BoardPostEntry) => void
  onPostSaved: (post: BoardPostEntry) => void
  onPostDeleted: (postId: string) => void
  onError: (error: string) => void
}

/** Toggle an id in an in-memory set without mutating it. */
function withId(set: Set<string>, id: string, present: boolean): Set<string> {
  const next = new Set(set)
  if (present) next.add(id)
  else next.delete(id)
  return next
}

export default function DiscussionBoard({
  discussionId, currentMember, posts, loading, error, isNoConnection, onRetry,
  hasMore, loadingMore, loadMoreError, onLoadMore, myReady, readyBusy, onReadyChange,
  isPast, canModerate, onPostCreated, onPostSaved, onPostDeleted, onError,
}: DiscussionBoardProps) {
  const [composerOpen, setComposerOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [postToDelete, setPostToDelete] = useState<BoardPostEntry | null>(null)
  const [revealedIds, setRevealedIds] = useState<Set<string>>(() => new Set())
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set())
  const sentinelRef = useRef<HTMLDivElement>(null)

  // Load the next page when the end of the feed scrolls into view.
  useEffect(() => {
    if (!hasMore || loadingMore || loadMoreError) return
    const el = sentinelRef.current
    if (!el) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) onLoadMore()
    }, { rootMargin: '200px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loadingMore, loadMoreError, onLoadMore])

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <KluvsSpinner size={48} />
      </div>
    )
  }

  if (error) {
    return <ErrorState message={error} isNoConnection={isNoConnection} onRetry={onRetry} compact inline />
  }

  const author = currentMember && {
    id: currentMember.id,
    name: currentMember.name,
    avatarUrl: currentMember.avatar_path ? getAvatarUrl(currentMember.avatar_path) : null,
  }

  return (
    <div>
      {author && (composerOpen ? (
        <BoardComposer
          discussionId={discussionId}
          author={author}
          onPostSaved={post => {
            setComposerOpen(false)
            onPostCreated(post)
          }}
          onCancel={() => setComposerOpen(false)}
          onError={onError}
        />
      ) : (
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="no-touch-target w-full flex items-center gap-3 text-left bg-[var(--color-bg-raised)] rounded-card px-4 py-3 border border-transparent hover:border-[var(--color-divider)] transition-colors duration-[120ms]"
        >
          <Avatar name={author.name} userId={String(author.id)} imageUrl={author.avatarUrl} isOwn size="md" />
          <span className="t-body-m text-[var(--color-text-placeholder)]">Share a thought about this discussion…</span>
        </button>
      ))}

      {!isPast && (
        <div className="flex items-center justify-between gap-3 mt-4">
          <p className="t-caption t-feature">Done the reading? Let the club know.</p>
          <TogglePill
            pressed={myReady}
            onChange={onReadyChange}
            offLabel="I’m ready"
            onLabel="Ready"
            disabled={readyBusy}
          />
        </div>
      )}

      {posts.length === 0 ? (
        <EmptyState
          heading="Start the conversation."
          body="Nobody has posted yet."
          illustration="empty-board"
          compact
          inline
        />
      ) : (
        <ul className="mt-2 divide-y divide-[var(--color-divider)]" aria-label="Board">
          {posts.map(entry => {
            const isOwn = currentMember?.id === entry.author.member_id
            if (entry.kind === 'ready') {
              return (
                <li key={entry.id}>
                  <BoardReadyEntry entry={entry} isOwn={isOwn} isPast={isPast} />
                </li>
              )
            }
            if (entry.id === editingId && author) {
              return (
                <li key={entry.id} className="py-4">
                  <BoardComposer
                    discussionId={discussionId}
                    author={author}
                    editingPost={entry}
                    onPostSaved={post => {
                      setEditingId(null)
                      onPostSaved(post)
                    }}
                    onCancel={() => setEditingId(null)}
                    onError={onError}
                  />
                </li>
              )
            }
            return (
              <li key={entry.id}>
                <BoardPost
                  post={entry}
                  isOwn={isOwn}
                  canModerate={canModerate}
                  revealed={revealedIds.has(entry.id)}
                  expanded={expandedIds.has(entry.id)}
                  onReveal={() => setRevealedIds(s => withId(s, entry.id, true))}
                  onHide={() => setRevealedIds(s => withId(s, entry.id, false))}
                  onExpand={() => setExpandedIds(s => withId(s, entry.id, true))}
                  onEdit={() => setEditingId(entry.id)}
                  onDelete={() => setPostToDelete(entry)}
                />
              </li>
            )
          })}
        </ul>
      )}

      {hasMore && (
        loadMoreError ? (
          <div className="flex items-center justify-center gap-2 py-4">
            <p className="t-caption">Couldn’t load more posts.</p>
            <Button variant="text" emphasized onClick={onLoadMore}>Retry</Button>
          </div>
        ) : (
          <div ref={sentinelRef} data-testid="board-sentinel" className="flex justify-center py-4">
            {loadingMore && <KluvsSpinner size={32} />}
          </div>
        )
      )}

      <DeleteBoardPostModal
        isOpen={!!postToDelete}
        onClose={() => setPostToDelete(null)}
        postToDelete={postToDelete}
        onPostDeleted={onPostDeleted}
        onError={onError}
      />
    </div>
  )
}
