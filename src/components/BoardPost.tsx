import { useLayoutEffect, useRef, useState } from 'react'
import type { BoardPost as BoardPostEntry } from '../types'
import { getAvatarUrl } from '../supabase'
import { formatBoardTime } from '../utils/board'
import Avatar from './ui/Avatar'
import KebabMenu, { type KebabMenuItem } from './ui/KebabMenu'
import SpoilerCover from './SpoilerCover'

// Post — design-system/docs/posts.md § 1 (component.post.*). Avatar lg, name, "handle · time
// · edited", the body in Body M with line breaks kept. Long bodies clamp at 6 lines with
// "Read more", which expands in place (no "Read less"). A spoiler-flagged body sits behind
// the Spoiler cover until the reader reveals it.
//
// Overflow: Edit + Delete on your own post; Delete only on someone else's post for owners
// and admins; nothing for everyone else.
interface BoardPostProps {
  post: BoardPostEntry
  isOwn: boolean
  canModerate: boolean
  revealed: boolean
  expanded: boolean
  onReveal: () => void
  onHide: () => void
  onExpand: () => void
  onEdit: () => void
  onDelete: () => void
}

export default function BoardPost({
  post, isOwn, canModerate, revealed, expanded, onReveal, onHide, onExpand, onEdit, onDelete,
}: BoardPostProps) {
  const { author } = post
  const bodyRef = useRef<HTMLParagraphElement>(null)
  const [isClamped, setIsClamped] = useState(false)
  const bodyVisible = !post.has_spoilers || revealed

  // Show "Read more" only when the 6-line clamp actually cuts the text.
  useLayoutEffect(() => {
    const el = bodyRef.current
    if (!el || expanded) {
      setIsClamped(false)
      return
    }
    setIsClamped(el.scrollHeight > el.clientHeight)
  }, [post.content, expanded, bodyVisible])

  const menuItems: KebabMenuItem[] = isOwn
    ? [
        { label: 'Edit', onClick: onEdit },
        { label: 'Delete', danger: true, onClick: onDelete },
      ]
    : canModerate
      ? [{ label: 'Delete', danger: true, onClick: onDelete }]
      : []

  const body = (
    <>
      <p
        ref={bodyRef}
        className={`t-body-m text-[var(--color-text-primary)] whitespace-pre-wrap break-words ${expanded ? '' : 'line-clamp-6'}`}
      >
        {post.content}
      </p>
      {isClamped && (
        <button
          type="button"
          onClick={onExpand}
          className="no-touch-target t-label text-[var(--color-label-variant)] mt-1 hover:underline"
        >
          Read more
        </button>
      )}
    </>
  )

  return (
    <article className="flex gap-3 py-4" aria-label={`Post by ${author.name}`}>
      <Avatar
        name={author.name}
        userId={String(author.member_id)}
        imageUrl={author.avatar_path ? getAvatarUrl(author.avatar_path) : null}
        isOwn={isOwn}
        size="lg"
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-start gap-2">
          <div className="flex-1 min-w-0">
            <p className="t-label text-[var(--color-text-primary)] truncate">{author.name}</p>
            <p className="t-caption truncate">
              @{author.handle.replace(/^@/, '')} · <time dateTime={post.created_at}>{formatBoardTime(post.created_at)}</time>
              {post.edited_at && ' · edited'}
            </p>
          </div>
          {menuItems.length > 0 && <KebabMenu items={menuItems} label="Post options" />}
        </div>
        <div className="mt-2">
          {post.has_spoilers ? (
            <SpoilerCover revealed={revealed} onReveal={onReveal} onHide={onHide}>
              {body}
            </SpoilerCover>
          ) : body}
        </div>
      </div>
    </article>
  )
}
