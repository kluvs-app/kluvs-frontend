import { FunctionError, invokeFunction } from '../supabase'
import type { BookDetail, BookSearchPage, BookSearchResult } from '../types'

/** The IDs of a book that may not be in the Kluvs library yet: search results and an author's top books. */
export type BookRef = Pick<BookSearchResult, 'book_id' | 'hardcover_book_id' | 'google_volume_id'>

/** Longest query the backend accepts. */
export const MAX_QUERY_LENGTH = 200

// Each page costs a request to Hardcover, so stop looking after a few empty ones
const MAX_EMPTY_PAGES = 3

/** The message for a failed book request: the backend's own when over the rate limit, else `fallback`. */
export function bookErrorMessage(err: unknown, fallback: string): string {
  return err instanceof FunctionError && err.status === 429 ? err.message : fallback
}

/** Identifies a book in a list. It stays the same when the book gets a Kluvs ID. */
export function bookRefKey(ref: BookRef): string {
  if (ref.hardcover_book_id != null) return `hardcover-${ref.hardcover_book_id}`
  if (ref.google_volume_id != null) return `google-${ref.google_volume_id}`
  return `kluvs-${ref.book_id}`
}

/**
 * One page of search results. The backend drops junk after paging, so a page can be empty with more
 * behind it: this skips those, and ends the search after `MAX_EMPTY_PAGES`.
 */
export async function searchBooks(q: string, limit: number, cursor: string | null = null): Promise<BookSearchPage> {
  let next = cursor
  for (let i = 0; i < MAX_EMPTY_PAGES; i++) {
    const params = new URLSearchParams({ q, limit: String(limit) })
    if (next) params.set('cursor', next)
    const { data, error } = await invokeFunction<BookSearchPage>(`book-search?${params}`, { method: 'GET' })
    if (error) throw error
    if (!data) throw new Error('Empty response from book-search')
    if (data.results.length > 0 || !data.next_cursor) return data
    next = data.next_cursor
  }
  return { results: [], next_cursor: null }
}

/** Loads a book, adding it to the library first when it has no Kluvs ID. */
export async function loadBookDetail(ref: BookRef): Promise<BookDetail> {
  const { data, error } = ref.book_id != null
    ? await invokeFunction<BookDetail>(`book-detail?id=${ref.book_id}`, { method: 'GET' })
    : await invokeFunction<BookDetail>('book-import', {
        method: 'POST',
        // The backend takes exactly one of the two
        body: ref.hardcover_book_id != null
          ? { hardcover_book_id: ref.hardcover_book_id }
          : { google_volume_id: ref.google_volume_id },
      })
  if (error) throw error
  if (!data) throw new Error('Empty response while loading a book')
  return data
}
