import type { BoardPost, BoardPostKind } from '../types'
import { formatRelativeTime } from './dates'

/** Hard limit on a post's text (`component.post.max-length`), in UTF-16 units like the spec. */
export const POST_MAX_LENGTH = 2000
/** The composer's counter shows within this many characters of the limit (`component.input-field.counter-threshold`). */
export const POST_COUNTER_THRESHOLD = 200
/** Entries per Board page. */
export const BOARD_PAGE_SIZE = 20

/** A new post's unsent text and spoiler switch, kept in memory while the composer is closed. */
export interface PostDraft {
  text: string
  hasSpoilers: boolean
}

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

/** An entry animating out of the feed, and the id of the entry it followed (null: it was first). */
export interface LeavingBoardEntry {
  entry: BoardPost
  afterId: string | null
}

/**
 * Compare two versions of the feed: the ids added at the top (ahead of every entry that was
 * already there; pages appended at the end don't count), and the entries removed, each with
 * the entry it followed.
 */
export function boardFeedChanges(previous: BoardPost[], next: BoardPost[]): { added: string[]; removed: LeavingBoardEntry[] } {
  const before = new Set(previous.map(p => p.id))
  const after = new Set(next.map(p => p.id))
  const firstKept = next.findIndex(p => before.has(p.id))
  const added = (firstKept === -1 ? next : next.slice(0, firstKept)).map(p => p.id)
  const removed = previous.flatMap((entry, i) =>
    after.has(entry.id) ? [] : [{ entry, afterId: i === 0 ? null : previous[i - 1].id }]
  )
  return { added, removed }
}

/** Put entries still animating out back into the feed, each after the entry it followed (at the top if that one is gone). */
export function withLeavingEntries(posts: BoardPost[], leaving: LeavingBoardEntry[]): BoardPost[] {
  const result = [...posts]
  for (const { entry, afterId } of leaving) {
    const at = afterId === null ? 0 : result.findIndex(p => p.id === afterId) + 1
    result.splice(at, 0, entry)
  }
  return result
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
