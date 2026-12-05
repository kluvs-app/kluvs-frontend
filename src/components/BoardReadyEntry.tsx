import type { BoardPost } from '../types'
import { getAvatarUrl } from '../supabase'
import { firstName, formatBoardTime } from '../utils/board'
import Avatar from './ui/Avatar'
import Icon from './ui/Icon'

// Ready entry — design-system/docs/posts.md § 3 (component.ready-entry.*). One line, lighter
// than a post: avatar md, "{First name} is ready for this discussion" in italic Caption with
// the name in medium labelVariant, a success check and the time. No overflow menu.
interface BoardReadyEntryProps {
  entry: BoardPost
  isOwn: boolean
  isPast: boolean
}

export default function BoardReadyEntry({ entry, isOwn, isPast }: BoardReadyEntryProps) {
  const { author } = entry
  const name = isOwn ? 'You' : firstName(author.name)
  const verb = isOwn ? (isPast ? 'were' : 'are') : (isPast ? 'was' : 'is')

  return (
    <div className="flex items-center gap-3 py-3">
      <Avatar
        name={author.name}
        userId={String(author.member_id)}
        imageUrl={author.avatar_path ? getAvatarUrl(author.avatar_path) : null}
        isOwn={isOwn}
        size="md"
      />
      <p className="t-caption flex-1 min-w-0">
        <span className="t-label text-[var(--color-label-variant)]">{name}</span>{' '}
        <span className="t-feature">{verb} ready for this discussion</span>
      </p>
      <Icon name="ic_ready" size={16} className="text-success" label="Ready" />
      <time dateTime={entry.created_at} className="t-fine-print text-[var(--color-text-placeholder)] shrink-0">
        {formatBoardTime(entry.created_at)}
      </time>
    </div>
  )
}
