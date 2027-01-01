import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import BookSearchInput from '../../components/BookSearchInput'
import { mockBook } from '../utils/mocks'
import { FunctionError } from '../../supabase'
import type { BookSearchResult } from '../../types'

const mockInvoke = vi.fn()
vi.mock('../../supabase', () => {
  class FunctionError extends Error {
    readonly status: number
    constructor(message: string, status: number) {
      super(message)
      this.status = status
    }
  }
  return {
    FunctionError,
    invokeFunction: (...args: unknown[]) => mockInvoke(...args),
  }
})

const hobbit: BookSearchResult = {
  source: 'hardcover',
  book_id: null,
  hardcover_book_id: 10,
  google_volume_id: null,
  title: 'The Hobbit',
  subtitle: null,
  authors: ['J.R.R. Tolkien'],
  release_year: 1937,
  pages: 310,
  cover_url: 'https://example.com/hobbit.jpg',
}
const mockSearchResults: BookSearchResult[] = [
  hobbit,
  { ...hobbit, book_id: 8, hardcover_book_id: 11, title: 'Fellowship of the Ring', release_year: 1954, cover_url: null },
]
const importedBook = { id: 7, title: 'The Hobbit', author: 'J.R.R. Tolkien', year: 1937 }

const searchResponse = (results: BookSearchResult[]) => ({ data: { results, next_cursor: null }, error: null })

// Fire a change event on the search input and advance through the 400ms debounce.
// Uses fireEvent (synchronous) to avoid userEvent's keystroke-delay timers conflicting
// with fake timers, then flushes via act so the async invokeFunction promise settles.
const triggerSearch = async (query: string) => {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: query } })
  await act(async () => { vi.advanceTimersByTime(400) })
}

describe('BookSearchInput', () => {
  const defaultProps = { onSelect: vi.fn() }

  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('Rendering', () => {
    it('should show search input when no initialBook', () => {
      render(<BookSearchInput {...defaultProps} />)
      expect(screen.getByRole('textbox', { name: /search for a book/i })).toBeInTheDocument()
    })

    it('should show selected book display when initialBook is provided', () => {
      render(<BookSearchInput {...defaultProps} initialBook={mockBook} />)
      expect(screen.getByText(mockBook.title)).toBeInTheDocument()
      expect(screen.getByText(mockBook.author)).toBeInTheDocument()
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    })

    it('should show clear button when book is selected', () => {
      render(<BookSearchInput {...defaultProps} initialBook={mockBook} />)
      expect(screen.getByRole('button', { name: /clear book selection/i })).toBeInTheDocument()
    })

    it('should show book cover image when initialBook has image_url', () => {
      const bookWithImage = { ...mockBook, image_url: 'https://example.com/cover.jpg' }
      render(<BookSearchInput {...defaultProps} initialBook={bookWithImage} />)
      expect(screen.getByRole('img', { name: mockBook.title })).toHaveAttribute('src', 'https://example.com/cover.jpg')
    })

    it('should replace covers that fail to load with the no-cover art', async () => {
      mockInvoke.mockResolvedValue(searchResponse([{ ...hobbit, book_id: 7 }]))
      const { container } = render(<BookSearchInput {...defaultProps} />)
      await triggerSearch('hobbit')
      fireEvent.error(screen.getByRole('img', { name: 'The Hobbit' }))
      expect(screen.queryByRole('img', { name: 'The Hobbit' })).not.toBeInTheDocument()
      expect(container.querySelector('.kluvs-no-cover')).toBeInTheDocument()

      await act(async () => { fireEvent.click(screen.getByRole('option')) })
      fireEvent.error(screen.getByRole('img', { name: 'The Hobbit' }))
      expect(screen.queryByRole('img', { name: 'The Hobbit' })).not.toBeInTheDocument()
      expect(container.querySelector('.kluvs-no-cover')).toBeInTheDocument()
    })

    it('should hide clear button when disabled', () => {
      render(<BookSearchInput {...defaultProps} initialBook={mockBook} disabled />)
      expect(screen.queryByRole('button', { name: /clear book selection/i })).not.toBeInTheDocument()
    })
  })

  describe('Search Behavior', () => {
    it('should call GET /book-search with the query after debounce', async () => {
      mockInvoke.mockResolvedValue(searchResponse(mockSearchResults))
      render(<BookSearchInput {...defaultProps} />)

      await triggerSearch('Tolkien')

      expect(mockInvoke).toHaveBeenCalledWith(
        'book-search?q=Tolkien&limit=10',
        { method: 'GET' }
      )
    })

    it('should not search when query is empty or whitespace', async () => {
      render(<BookSearchInput {...defaultProps} />)

      await triggerSearch('   ')

      expect(mockInvoke).not.toHaveBeenCalled()
    })

    it('should show results in dropdown after successful search', async () => {
      mockInvoke.mockResolvedValue(searchResponse(mockSearchResults))
      render(<BookSearchInput {...defaultProps} />)

      await triggerSearch('Tolkien')

      expect(screen.getByText('The Hobbit')).toBeInTheDocument()
      expect(screen.getByText('Fellowship of the Ring')).toBeInTheDocument()
    })

    it('should show "No books found" when search returns empty', async () => {
      mockInvoke.mockResolvedValue(searchResponse([]))
      render(<BookSearchInput {...defaultProps} />)

      await triggerSearch('xyznotabook')

      expect(screen.getByText(/no books found/i)).toBeInTheDocument()
    })

    it('should show error when search fails', async () => {
      mockInvoke.mockResolvedValue({ data: null, error: new Error('Search failed') })
      render(<BookSearchInput {...defaultProps} />)

      await triggerSearch('Tolkien')

      expect(screen.getByText('Search failed. Please try again.')).toBeInTheDocument()
    })

    it('should say when there were too many searches', async () => {
      mockInvoke.mockResolvedValue({ data: null, error: new FunctionError('Too many requests, try again later', 429) })
      render(<BookSearchInput {...defaultProps} />)

      await triggerSearch('Tolkien')

      expect(screen.getByText('Too many requests, try again later')).toBeInTheDocument()
    })
  })

  describe('Book Selection', () => {
    const pick = (title: string) => act(async () => { fireEvent.click(screen.getByText(title)) })
    const clear = () => fireEvent.click(screen.getByRole('button', { name: /clear book selection/i }))

    const setupWithResults = async (importResponse: unknown = { data: { book: importedBook }, error: null }) => {
      mockInvoke.mockImplementation(async (endpoint: string) =>
        endpoint === 'book-import' ? importResponse : searchResponse(mockSearchResults)
      )
      const utils = render(<BookSearchInput {...defaultProps} />)
      await triggerSearch('Tolkien')
      return utils
    }
    const imports = () => mockInvoke.mock.calls.filter(([endpoint]) => endpoint === 'book-import')

    it('should show the picked book while it is being imported', async () => {
      await setupWithResults(new Promise(() => {}))
      await pick('The Hobbit')

      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
      expect(screen.getByText('The Hobbit')).toBeInTheDocument()
      expect(defaultProps.onSelect).not.toHaveBeenCalled()
    })

    it('should import a book that is not in the library and return its ID', async () => {
      await setupWithResults()
      await pick('The Hobbit')

      expect(mockInvoke).toHaveBeenCalledWith('book-import', { method: 'POST', body: { hardcover_book_id: 10 } })
      expect(defaultProps.onSelect).toHaveBeenCalledWith(7)
    })

    it('should use the ID of a book that is in the library without importing it', async () => {
      await setupWithResults()
      await pick('Fellowship of the Ring')

      expect(defaultProps.onSelect).toHaveBeenCalledWith(8)
      expect(imports()).toHaveLength(0)
    })

    it('should show an error and go back to the search when the import fails', async () => {
      await setupWithResults({ data: null, error: new Error('unavailable') })
      await pick('The Hobbit')

      expect(screen.getByText('Could not add this book. Please try again.')).toBeInTheDocument()
      expect(screen.getByRole('textbox')).toBeInTheDocument()
      expect(defaultProps.onSelect).not.toHaveBeenCalled()
    })

    it('should say when there were too many imports', async () => {
      await setupWithResults({ data: null, error: new FunctionError('Too many requests, try again later', 429) })
      await pick('The Hobbit')

      expect(screen.getByText('Too many requests, try again later')).toBeInTheDocument()
    })

    it('should leave nothing selected when the pick that replaces another fails', async () => {
      await setupWithResults({ data: null, error: new Error('unavailable') })
      await pick('Fellowship of the Ring')
      clear()
      await triggerSearch('Tolkien')
      await pick('The Hobbit')

      expect(defaultProps.onSelect.mock.calls).toEqual([[8], [null]])
    })

    it('should not select a book whose import ends after the picker is gone', async () => {
      let answer = (_: unknown) => {}
      const { unmount } = await setupWithResults(new Promise(resolve => { answer = resolve }))
      await pick('The Hobbit')
      unmount()
      await act(async () => { answer({ data: { book: importedBook }, error: null }) })

      expect(defaultProps.onSelect).not.toHaveBeenCalled()
    })
  })

  describe('Clear Behavior', () => {
    it('should go back to the search input and clear the selection', () => {
      render(<BookSearchInput {...defaultProps} initialBook={mockBook} />)
      fireEvent.click(screen.getByRole('button', { name: /clear book selection/i }))
      expect(screen.getByRole('textbox')).toBeInTheDocument()
      expect(defaultProps.onSelect).toHaveBeenCalledWith(null)
    })
  })
})
