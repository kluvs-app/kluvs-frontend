import type { BoardPost, BoardPostKind } from '../types'
import { formatRelativeTime } from './dates'

/** Hard limit on a post's text (`component.post.max-length`), in UTF-16 units like the spec. */
export const POST_MAX_LENGTH = 2000
/** The composer's counter shows within this many characters of the limit (`component.input-field.counter-threshold`). */
export const POST_COUNTER_THRESHOLD = 200
/** Entries per Board page. */
export const BOARD_PAGE_SIZE = 20

const KNOWN_KINDS: readonly BoardPostKind[] = ['post', 'ready']

/**
 * Drop entries this client can't draw. The spec lists `post` and `ready` today, but the
 * server may send new kinds before this client knows them, so the Board renders nothing
 * for those.
 */
export function knownBoardEntries(posts: BoardPost[]): BoardPost[] {
  return posts.filter(p => KNOWN_KINDS.includes(p.kind))
}

/** Append a page to the feed, skipping entries already in it. */
export function appendBoardPage(current: BoardPost[], page: BoardPost[]): BoardPost[] {
  const seen = new Set(current.map(p => p.id))
  return [...current, ...page.filter(p => !seen.has(p.id))]
}

/** Put an entry at the top of the feed, removing any earlier copy of it. */
export function prependBoardEntry(current: BoardPost[], entry: BoardPost): BoardPost[] {
  return [entry, ...current.filter(p => p.id !== entry.id)]
}

/** The Board's time label (design-system docs/posts.md § Time): "Just now", "5m", "3h", "Yesterday", "Dec 4". */
export function formatBoardTime(iso: string, now: Date = new Date()): string {
  const label = formatRelativeTime(new Date(iso), now)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** First word of a member's name, for the Ready entry. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name
}
