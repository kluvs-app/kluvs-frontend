import { describe, it, expect, vi, beforeEach } from 'vitest'
import { bookRefKey, loadBookDetail, searchBooks } from '../../services/books'

const mockInvoke = vi.fn()
vi.mock('../../supabase', () => ({
  invokeFunction: (...args: unknown[]) => mockInvoke(...args),
}))

const ref = { book_id: null, hardcover_book_id: null, google_volume_id: null }

beforeEach(() => {
  mockInvoke.mockReset()
})

describe('bookRefKey', () => {
  it('does not change when the book gets a Kluvs ID', () => {
    expect(bookRefKey({ ...ref, hardcover_book_id: 5 })).toBe(bookRefKey({ ...ref, hardcover_book_id: 5, book_id: 1 }))
  })

  it('tells IDs of different sources apart', () => {
    const keys = [
      bookRefKey({ ...ref, hardcover_book_id: 5 }),
      bookRefKey({ ...ref, google_volume_id: '5' }),
      bookRefKey({ ...ref, book_id: 5 }),
    ]
    expect(new Set(keys).size).toBe(3)
  })
})

describe('searchBooks', () => {
  it('ends the search after three empty pages', async () => {
    mockInvoke.mockResolvedValue({ data: { results: [], next_cursor: 'more' }, error: null })
    expect(await searchBooks('study guide', 10)).toEqual({ results: [], next_cursor: null })
    expect(mockInvoke).toHaveBeenCalledTimes(3)
  })

  it('throws when the call fails or returns nothing', async () => {
    mockInvoke.mockResolvedValueOnce({ data: null, error: new Error('down') })
    await expect(searchBooks('dune', 10)).rejects.toThrow('down')
    mockInvoke.mockResolvedValueOnce({ data: null, error: null })
    await expect(searchBooks('dune', 10)).rejects.toThrow()
  })
})

describe('loadBookDetail', () => {
  it('sends only the Hardcover ID when a book has both', async () => {
    mockInvoke.mockResolvedValue({ data: {}, error: null })
    await loadBookDetail({ ...ref, hardcover_book_id: 5, google_volume_id: 'vol-1' })
    expect(mockInvoke).toHaveBeenCalledWith('book-import', { method: 'POST', body: { hardcover_book_id: 5 } })
  })

  it('throws when the call fails or returns nothing', async () => {
    mockInvoke.mockResolvedValueOnce({ data: null, error: new Error('down') })
    await expect(loadBookDetail({ ...ref, book_id: 1 })).rejects.toThrow('down')
    mockInvoke.mockResolvedValueOnce({ data: null, error: null })
    await expect(loadBookDetail({ ...ref, book_id: 1 })).rejects.toThrow()
  })
})
