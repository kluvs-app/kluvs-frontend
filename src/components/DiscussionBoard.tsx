import { useEffect, useRef, useState, type AnimationEvent } from 'react'
import type { BoardPost as BoardPostEntry, Member } from '../types'
import { getAvatarUrl } from '../supabase'
import { boardFeedChanges, withLeavingEntries, type LeavingBoardEntry, type PostDraft } from '../utils/board'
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
// Ready row act on the feed, so they wait for it. Revealed spoilers, expanded posts and the new
// post's draft are kept in memory only, never persisted.
//
// Entries the reader adds or removes (a new post or Ready entry at the top, a deleted post or
// Ready entry) animate in and out. The feed only changes outside a (re)load through the reader's
// own actions, so any change at the top or removal seen while not loading animates; first loads,
// refetches (which go through loading), appended pages and edits in place don't. A removed entry
// stays rendered until its leave animation ends, or LEAVE_FALLBACK_MS passes if it never fires.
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

const EMPTY_DRAFT: PostDraft = { text: '', hasSpoilers: false }

/** Drops leaving entries even if their animationend never fires; a little over motion.duration.screen. */
const LEAVE_FALLBACK_MS = 400

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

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
  const [draft, setDraft] = useState<PostDraft>(EMPTY_DRAFT)
  const [enteringIds, setEnteringIds] = useState<Set<string>>(() => new Set())
  const [leaving, setLeaving] = useState<LeavingBoardEntry[]>([])
  const [lastFeed, setLastFeed] = useState({ posts, loading })
  const sentinelRef = useRef<HTMLDivElement>(null)

  // Work out what to animate when the feed changes (adjusting state during render, so the
  // entering and leaving rows show on the same paint as the change).
  if (lastFeed.posts !== posts || lastFeed.loading !== loading) {
    setLastFeed({ posts, loading })
    if (loading || lastFeed.loading || prefersReducedMotion()) {
      if (enteringIds.size > 0) setEnteringIds(new Set())
      if (leaving.length > 0) setLeaving([])
    } else {
      const { added, removed } = boardFeedChanges(withLeavingEntries(lastFeed.posts, leaving), posts)
      const nextIds = new Set(posts.map(p => p.id))
      const leavingIds = new Set(leaving.map(l => l.entry.id))
      if (added.length > 0) setEnteringIds(ids => new Set([...ids, ...added]))
      const kept = leaving.filter(l => !nextIds.has(l.entry.id))
      const newlyRemoved = removed.filter(r => !leavingIds.has(r.entry.id))
      if (kept.length !== leaving.length || newlyRemoved.length > 0) setLeaving([...kept, ...newlyRemoved])
    }
  }

  useEffect(() => {
    if (leaving.length === 0) return
    const timer = setTimeout(() => setLeaving([]), LEAVE_FALLBACK_MS)
    return () => clearTimeout(timer)
  }, [leaving])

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

  const shown = withLeavingEntries(posts, leaving)
  const leavingIds = new Set(leaving.map(l => l.entry.id))
  const draftPreview = draft.text.trim()

  const handleEntryAnimationEnd = (e: AnimationEvent<HTMLLIElement>, id: string) => {
    if (e.target !== e.currentTarget) return
    if (leavingIds.has(id)) setLeaving(l => l.filter(x => x.entry.id !== id))
    else setEnteringIds(ids => withId(ids, id, false))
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
          draft={draft}
          onPostSaved={post => {
            setComposerOpen(false)
            setDraft(EMPTY_DRAFT)
            onPostCreated(post)
          }}
          onClose={closed => {
            setDraft(closed)
            setComposerOpen(false)
          }}
          onError={onError}
        />
      ) : (
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="no-touch-target w-full flex items-center gap-3 text-left bg-[var(--color-bg-raised)] rounded-card px-4 py-3 border border-transparent hover:border-[var(--color-divider)] transition-colors duration-[120ms]"
        >
          <Avatar name={author.name} userId={String(author.id)} imageUrl={author.avatarUrl} isOwn size="md" />
          {draftPreview ? (
            <span className="t-body-m min-w-0 truncate text-[var(--color-text-primary)]">{draftPreview}</span>
          ) : (
            <span className="t-body-m text-[var(--color-text-placeholder)]">Share a thought about this discussion…</span>
          )}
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

      {shown.length === 0 ? (
        <EmptyState
          heading="Start the conversation."
          body="Nobody has posted yet."
          illustration="empty-board"
          compact
          inline
        />
      ) : (
        <ul className="mt-2 divide-y divide-[var(--color-divider)]" aria-label="Board">
          {shown.map(entry => {
            const isOwn = currentMember?.id === entry.author.member_id
            const isLeaving = leavingIds.has(entry.id)
            const motion = {
              className: isLeaving ? 'board-entry-leave' : enteringIds.has(entry.id) ? 'board-entry-enter' : undefined,
              onAnimationEnd: (e: AnimationEvent<HTMLLIElement>) => handleEntryAnimationEnd(e, entry.id),
              inert: isLeaving,
              'aria-hidden': isLeaving || undefined,
            }
            if (entry.kind === 'ready') {
              return (
                <li key={entry.id} {...motion}>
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
                    onClose={() => setEditingId(null)}
                    onError={onError}
                  />
                </li>
              )
            }
            return (
              <li key={entry.id} {...motion}>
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
