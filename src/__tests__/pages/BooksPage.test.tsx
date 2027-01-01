import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, fireEvent, within } from '../utils/test-utils'
import { MemoryRouter } from 'react-router-dom'
import BooksPage from '../../pages/BooksPage'
import { FunctionError } from '../../supabase'
import type { AuthorDetail, AuthorTopBook, Book, BookDetail, BookSearchResult, ShelfEntry } from '../../types'

// ── MobileTopBarContext mock ───────────────────────────────────────────────────

const mockSetTopBar = vi.fn()
const mockResetTopBar = vi.fn()

vi.mock('../../contexts/MobileTopBarContext', () => ({
  useMobileTopBar: () => ({ setTopBar: mockSetTopBar, resetTopBar: mockResetTopBar, state: {} }),
}))

// ── Supabase mock ──────────────────────────────────────────────────────────────

vi.mock('../../supabase', () => {
  const mockClient = {
    auth: { getSession: vi.fn(), onAuthStateChange: vi.fn() },
    functions: { invoke: vi.fn() },
  }
  class FunctionError extends Error {
    readonly status: number
    constructor(message: string, status: number) {
      super(message)
      this.status = status
    }
  }
  return {
    supabase: mockClient,
    FunctionError,
    invokeFunction: (...args: any[]) => mockClient.functions.invoke(...args),
    getAvatarUrl: (path: string) => `https://example.com/${path}`,
  }
})

// ── Mock data ──────────────────────────────────────────────────────────────────

/** On Hardcover, not in the library yet. */
const gatsbyResult: BookSearchResult = {
  source: 'hardcover',
  book_id: null,
  hardcover_book_id: 100,
  google_volume_id: null,
  title: 'The Great Gatsby',
  subtitle: null,
  authors: ['F. Scott Fitzgerald'],
  release_year: 1925,
  pages: 180,
  cover_url: 'https://example.com/gatsby.jpg',
}

const orwellResult: BookSearchResult = {
  ...gatsbyResult,
  hardcover_book_id: 200,
  title: '1984',
  authors: ['George Orwell'],
  release_year: 1949,
}

const savedGatsby: Book = {
  id: 42,
  title: 'The Great Gatsby',
  subtitle: 'A Story of the Jazz Age',
  author: 'F. Scott Fitzgerald',
  year: 1925,
  isbn: '0000000000',
  page_count: 180,
  image_url: 'https://example.com/gatsby.jpg',
  description: 'A tale of the American Dream.',
}

const tenderTopBook: AuthorTopBook = {
  book_id: null,
  hardcover_book_id: 101,
  google_volume_id: null,
  title: 'Tender Is the Night',
  release_year: 1934,
  cover_url: null,
}

const fitzgerald: AuthorDetail = {
  name: 'Francis Scott Fitzgerald',
  description: 'American novelist',
  bio: 'Francis Scott Key Fitzgerald was an American novelist.',
  bio_source: 'hardcover',
  image_url: 'https://example.com/fitzgerald.jpg',
  born_year: 1896,
  death_year: 1940,
  wikipedia_url: null,
  top_books: [tenderTopBook],
}

const gatsbyDetail: BookDetail = {
  book: savedGatsby,
  authors: [fitzgerald],
  genres: ['Fiction', 'Classics', 'Romance', 'Literary', 'Historical', 'Sixth genre'],
  default_edition: {
    id: 1,
    book_id: 42,
    hardcover_edition_id: 1,
    google_volume_id: null,
    title: null,
    format: 'physical',
    format_detail: null,
    pages: 180,
    audio_seconds: null,
    isbn_13: '9780743273565',
    isbn_10: '0743273567',
    asin: null,
    publisher: 'Scribner',
    release_date: null,
    language: 'en',
    cover_url: null,
  },
  default_editions: { physical: null, audio: null, ebook: null },
  editions_count: 1,
  hardcover_url: 'https://hardcover.app/id/book/100',
}

const shelfEntry = (overrides: Partial<ShelfEntry> = {}): ShelfEntry => ({
  shelf: 'read',
  updated_at: '2026-01-01T00:00:00Z',
  finished_at: null,
  source: 'manual',
  book: savedGatsby,
  ...overrides,
})

// ── Backend ────────────────────────────────────────────────────────────────────

type Handler = (endpoint: string, options: { method: string; body?: any }) => unknown

const ok = (data: unknown) => ({ data, error: null })
const fail = (message = 'failed') => ({ data: null, error: new Error(message) })
const tooMany = () => ({ data: null, error: new FunctionError('Too many requests, try again later', 429) })

let mockSupabase: any
/** Answers by operation, e.g. `GET book-search`. Tests override the ones they care about. */
let backend: Record<string, Handler>

/** Every call to an Edge Function, as `METHOD endpoint?query`. */
const calls = (functionName: string): string[] =>
  mockSupabase.functions.invoke.mock.calls
    .filter(([endpoint]: [string]) => endpoint.split('?')[0] === functionName)
    .map(([endpoint, options]: [string, { method: string }]) => `${options.method} ${endpoint}`)

beforeEach(async () => {
  vi.useFakeTimers()

  const mod = await import('../../supabase')
  mockSupabase = mod.supabase as any
  vi.clearAllMocks()

  mockSupabase.auth.getSession.mockResolvedValue({
    data: { session: { user: { id: 'user-1' } } },
    error: null,
  })
  mockSupabase.auth.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  })

  backend = {
    'GET shelf': endpoint => endpoint.includes('book_id=')
      ? ok({ success: true, shelf: null })
      : ok({ success: true, shelves: [] }),
    'POST shelf': (_, { body }) => ok({ success: true, shelf: body.shelf }),
    'DELETE shelf': () => ok({ success: true, shelf: null }),
    'GET like': () => ok({ success: true, liked: false }),
    'POST like': () => ok({ success: true, liked: true }),
    'GET book-search': () => ok({ results: [gatsbyResult], next_cursor: null }),
    'GET book-detail': () => ok(gatsbyDetail),
    'POST book-import': () => ok(gatsbyDetail),
  }
  mockSupabase.functions.invoke.mockImplementation(async (endpoint: string, options: any) =>
    backend[`${options?.method} ${endpoint.split('?')[0]}`]?.(endpoint, options) ?? ok(null)
  )
})

afterEach(() => {
  vi.useRealTimers()
})

// ── Helpers ────────────────────────────────────────────────────────────────────

const settle = () => act(async () => { await vi.advanceTimersByTimeAsync(0) })

async function click(element: HTMLElement) {
  await act(async () => {
    fireEvent.click(element)
    await vi.advanceTimersByTimeAsync(0)
  })
}

async function renderPage(shelves: ShelfEntry[] = []) {
  if (shelves.length > 0) {
    backend['GET shelf'] = endpoint => endpoint.includes('book_id=')
      ? ok({ success: true, shelf: shelves[0].shelf })
      : ok({ success: true, shelves })
  }
  render(<MemoryRouter><BooksPage /></MemoryRouter>)
  await settle()
}

// The header search icon and the "Search for a book" empty-state CTA share an
// accessible name — always grab the header icon (rendered first in the DOM).
const openSearch = () => click(screen.getAllByRole('button', { name: /search for a book/i })[0])

async function typeQuery(query: string) {
  fireEvent.change(screen.getByRole('textbox', { name: /search for a book/i }), { target: { value: query } })
  await act(async () => { await vi.advanceTimersByTimeAsync(400) })
}

async function searchFor(query: string) {
  await openSearch()
  await typeQuery(query)
}

/** Renders the page, searches and opens the first result. */
async function openGatsby() {
  await renderPage()
  await searchFor('gatsby')
  await click(screen.getByText('The Great Gatsby'))
}

const panelHeading = () => screen.queryByRole('heading', { name: /the great gatsby/i })

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('BooksPage', () => {
  describe('My Shelf', () => {
    it('renders the heading and the search button', async () => {
      await renderPage()
      expect(screen.getByRole('heading', { name: /my shelf/i })).toBeInTheDocument()
      expect(screen.getAllByRole('button', { name: /search for a book/i }).length).toBeGreaterThan(0)
    })

    it('fetches the shelves on mount and shows the empty state when there are none', async () => {
      await renderPage()
      expect(calls('shelf')).toEqual(['GET shelf'])
      expect(screen.getByText(/nothing shelved yet/i)).toBeInTheDocument()
    })

    it('shows an error when the shelves fail to load', async () => {
      backend['GET shelf'] = () => { throw new Error('network') }
      await renderPage()
      expect(screen.getByText(/could not load shelves/i)).toBeInTheDocument()
    })

    it('empty-state CTA switches to the search view', async () => {
      await renderPage()
      await click(screen.getByText('Search for a book'))
      expect(screen.getByRole('button', { name: /back to my shelf/i })).toBeInTheDocument()
      expect(screen.getByText(/start typing\./i)).toBeInTheDocument()
    })

    it('groups books by shelf, with Currently Reading first', async () => {
      await renderPage([
        shelfEntry({ shelf: 'want_to_read', book: { ...savedGatsby, id: 1, title: 'Book A' } }),
        shelfEntry({ shelf: 'currently_reading', book: { ...savedGatsby, id: 2, title: 'Book B' } }),
      ])
      expect(screen.getByText('Book A')).toBeInTheDocument()
      expect(screen.getByText('Book B')).toBeInTheDocument()
      const headings = screen.getAllByText(/currently reading|want to read/i)
      expect(headings[0]).toHaveTextContent(/currently reading/i)
      expect(headings[1]).toHaveTextContent(/want to read/i)
    })

    it('shows a "with Kluvs" corner only on session-sourced covers', async () => {
      await renderPage([
        shelfEntry({ shelf: 'currently_reading', source: 'session', book: { ...savedGatsby, id: 1, title: 'Book A' } }),
        shelfEntry({ shelf: 'read', source: 'manual', book: { ...savedGatsby, id: 2, title: 'Book B' } }),
      ])
      expect(screen.getByLabelText(/reading with kluvs/i)).toBeInTheDocument()
      expect(screen.queryByLabelText(/^read with kluvs$/i)).not.toBeInTheDocument()
    })

    it('skips shelf entries with an unknown shelf value', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      await renderPage([
        shelfEntry({ book: { ...savedGatsby, id: 1, title: 'Book A' } }),
        shelfEntry({ shelf: 'paused' as any, book: { ...savedGatsby, id: 2, title: 'Book B' } }),
      ])
      expect(screen.getByText('Book A')).toBeInTheDocument()
      expect(screen.queryByText('Book B')).not.toBeInTheDocument()
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('paused'))
    })

    it('shows the empty state when every shelf entry is unknown', async () => {
      vi.spyOn(console, 'warn').mockImplementation(() => {})
      await renderPage([shelfEntry({ shelf: 'archived' as any })])
      expect(screen.getByText(/nothing shelved yet/i)).toBeInTheDocument()
    })
  })

  describe('Search', () => {
    it('opens on the "Start typing" state, and back returns to My Shelf', async () => {
      await renderPage()
      await openSearch()
      expect(screen.getByText(/start typing\./i)).toBeInTheDocument()

      await click(screen.getByRole('button', { name: /back to my shelf/i }))
      expect(screen.getByText(/nothing shelved yet/i)).toBeInTheDocument()
    })

    it('sends the encoded query to book-search after the debounce', async () => {
      await renderPage()
      await searchFor('war & peace')
      expect(calls('book-search')).toEqual(['GET book-search?q=war+%26+peace&limit=12'])
    })

    it('shows the title, authors and year of each result', async () => {
      backend['GET book-search'] = () => ok({ results: [gatsbyResult, orwellResult], next_cursor: null })
      await renderPage()
      await searchFor('classics')
      expect(screen.getByText('The Great Gatsby')).toBeInTheDocument()
      expect(screen.getByText('George Orwell · 1949')).toBeInTheDocument()
    })

    it('shows the no-results message', async () => {
      backend['GET book-search'] = () => ok({ results: [], next_cursor: null })
      await renderPage()
      await searchFor('xyznotfound')
      expect(screen.getByText(/no matches/i)).toBeInTheDocument()
    })

    it('looks past an empty page that has more behind it', async () => {
      backend['GET book-search'] = endpoint => endpoint.includes('cursor=')
        ? ok({ results: [gatsbyResult], next_cursor: null })
        : ok({ results: [], next_cursor: 'page-2' })
      await renderPage()
      await searchFor('gatsby')
      expect(screen.getByText('The Great Gatsby')).toBeInTheDocument()
      expect(screen.queryByText(/no matches/i)).not.toBeInTheDocument()
    })

    it('shows an error when the search fails', async () => {
      backend['GET book-search'] = () => fail()
      await renderPage()
      await searchFor('gatsby')
      expect(screen.getByText(/search failed/i)).toBeInTheDocument()
    })

    it('does not search for a blank query', async () => {
      await renderPage()
      await searchFor('   ')
      expect(calls('book-search')).toEqual([])
    })

    it('ignores the response of an older query', async () => {
      let answerFirst = (_: unknown) => {}
      backend['GET book-search'] = endpoint => endpoint.includes('q=gatsby')
        ? new Promise(resolve => { answerFirst = resolve })
        : ok({ results: [orwellResult], next_cursor: null })
      await renderPage()
      await searchFor('gatsby')
      await typeQuery('1984')
      await act(async () => { answerFirst(ok({ results: [gatsbyResult], next_cursor: null })) })

      expect(screen.getByText('1984')).toBeInTheDocument()
      expect(screen.queryByText('The Great Gatsby')).not.toBeInTheDocument()
    })

    it('the clear button empties the query and the results', async () => {
      await renderPage()
      await openSearch()
      expect(screen.queryByRole('button', { name: /clear search/i })).not.toBeInTheDocument()
      await typeQuery('gatsby')

      await click(screen.getByRole('button', { name: /clear search/i }))
      expect(screen.getByRole('textbox', { name: /search for a book/i })).toHaveValue('')
      expect(screen.queryByText('The Great Gatsby')).not.toBeInTheDocument()
      expect(screen.getByText(/start typing\./i)).toBeInTheDocument()
    })
  })

  describe('Opening a book', () => {
    it('imports a search result that is not in the library, by its Hardcover ID', async () => {
      await openGatsby()
      expect(mockSupabase.functions.invoke).toHaveBeenCalledWith(
        'book-import', { method: 'POST', body: { hardcover_book_id: 100 } }
      )
      expect(calls('book-detail')).toEqual([])
      expect(panelHeading()).toBeInTheDocument()
    })

    it('imports by the Google volume ID when there is no Hardcover ID', async () => {
      backend['GET book-search'] = () => ok({
        results: [{ ...gatsbyResult, source: 'google', hardcover_book_id: null, google_volume_id: 'vol-1' }],
        next_cursor: null,
      })
      await openGatsby()
      expect(mockSupabase.functions.invoke).toHaveBeenCalledWith(
        'book-import', { method: 'POST', body: { google_volume_id: 'vol-1' } }
      )
    })

    it('opens a search result that is in the library without importing it', async () => {
      backend['GET book-search'] = () => ok({ results: [{ ...gatsbyResult, book_id: 42 }], next_cursor: null })
      await openGatsby()
      expect(calls('book-detail')).toEqual(['GET book-detail?id=42'])
      expect(calls('book-import')).toEqual([])
    })

    it.each([
      ['with a Google ID', { ...savedGatsby, external_google_id: 'vol-1' }],
      ['without a Google ID', savedGatsby],
    ])('opens a shelved book %s without sending a POST', async (_, book) => {
      await renderPage([shelfEntry({ book })])
      await click(screen.getByText('The Great Gatsby'))

      expect(calls('book-detail')).toEqual(['GET book-detail?id=42'])
      const methods = mockSupabase.functions.invoke.mock.calls.map(([, options]: any) => options.method)
      expect(methods).not.toContain('POST')
      expect(panelHeading()).toBeInTheDocument()
    })

    it('imports a book only once, even when it is opened again', async () => {
      await openGatsby()
      await click(screen.getByRole('button', { name: /^close$/i }))
      await click(screen.getByText('The Great Gatsby'))

      expect(calls('book-import')).toHaveLength(1)
      expect(calls('book-detail')).toEqual(['GET book-detail?id=42'])
    })

    it('does not load the book again when it is already open', async () => {
      await openGatsby()
      await click(screen.getAllByText('The Great Gatsby')[0])
      expect(calls('book-import')).toHaveLength(1)
      expect(calls('book-detail')).toEqual([])
    })

    it('uses the returned ID when the book was merged into another', async () => {
      backend['GET book-detail'] = () => ok({ ...gatsbyDetail, book: { ...savedGatsby, id: 77 } })
      await renderPage([shelfEntry()])
      await click(screen.getByText('The Great Gatsby'))
      await click(screen.getByRole('button', { name: /like this book/i }))
      expect(mockSupabase.functions.invoke).toHaveBeenCalledWith('like', { method: 'POST', body: { book_id: 77 } })
    })

    it('ignores a book that finishes loading after another was opened', async () => {
      let answerFirst = (_: unknown) => {}
      backend['GET book-search'] = () => ok({ results: [gatsbyResult, orwellResult], next_cursor: null })
      backend['POST book-import'] = (_, { body }) => body.hardcover_book_id === 100
        ? new Promise(resolve => { answerFirst = resolve })
        : ok({ ...gatsbyDetail, book: { ...savedGatsby, id: 43, title: '1984' } })
      await openGatsby()
      await click(screen.getByText('1984'))
      await act(async () => { answerFirst(ok(gatsbyDetail)) })

      expect(screen.getByRole('heading', { name: '1984' })).toBeInTheDocument()
      expect(panelHeading()).not.toBeInTheDocument()
    })

    it('sets the top bar for the view it was opened from, and its back button closes the panel', async () => {
      await openGatsby()
      expect(mockSetTopBar).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Book', backLabel: 'Search', onBack: expect.any(Function) })
      )
      await act(async () => { mockSetTopBar.mock.lastCall![0].onBack() })
      expect(panelHeading()).not.toBeInTheDocument()
    })

    it('sets the back label to My Shelf for a shelved book', async () => {
      await renderPage([shelfEntry()])
      await click(screen.getByText('The Great Gatsby'))
      expect(mockSetTopBar).toHaveBeenCalledWith(expect.objectContaining({ backLabel: 'My Shelf' }))
    })
  })

  describe('When a book fails to load', () => {
    it('keeps the panel open with an error, and like and shelf disabled', async () => {
      backend['POST book-import'] = () => fail()
      await openGatsby()

      expect(panelHeading()).toBeInTheDocument()
      expect(screen.getByText(/could not load this book/i)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /like this book/i })).toBeDisabled()
      expect(screen.getByRole('button', { name: /add to shelf/i })).toBeDisabled()
    })

    it('Retry loads the book', async () => {
      backend['POST book-import'] = () => fail()
      await openGatsby()
      backend['POST book-import'] = () => ok(gatsbyDetail)
      await click(screen.getByRole('button', { name: /retry/i }))

      expect(screen.queryByText(/could not load this book/i)).not.toBeInTheDocument()
      expect(screen.getByText('A tale of the American Dream.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /like this book/i })).toBeEnabled()
    })
  })

  describe('Book details', () => {
    it('shows the subtitle, description and edition details', async () => {
      await openGatsby()
      expect(screen.getByText('A Story of the Jazz Age')).toBeInTheDocument()
      expect(screen.getByText('A tale of the American Dream.')).toBeInTheDocument()
      expect(screen.getByText('F. Scott Fitzgerald · 1925 · 180 pages · Scribner')).toBeInTheDocument()
      expect(screen.getByText('9780743273565')).toBeInTheDocument()
      expect(screen.getByText('English')).toBeInTheDocument()
    })

    it.each([
      ['ISBN-10', { ...gatsbyDetail.default_edition!, isbn_13: null }, '0743273567'],
      ["the book's own ISBN", null, '0000000000'],
    ])('falls back to %s', async (_, default_edition, isbn) => {
      backend['POST book-import'] = () => ok({ ...gatsbyDetail, default_edition })
      await openGatsby()
      expect(screen.getByText(isbn)).toBeInTheDocument()
    })

    it('shows the first five genres with the Hardcover credit', async () => {
      await openGatsby()
      expect(screen.getByText('Fiction')).toBeInTheDocument()
      expect(screen.getByText('Historical')).toBeInTheDocument()
      expect(screen.queryByText('Sixth genre')).not.toBeInTheDocument()

      await click(screen.getByRole('button', { name: /book data source/i }))
      expect(screen.getByRole('link', { name: 'Hardcover' })).toHaveAttribute('href', 'https://hardcover.app/id/book/100')
    })

    it('shows the credit even without genres', async () => {
      backend['POST book-import'] = () => ok({ ...gatsbyDetail, genres: [] })
      await openGatsby()
      expect(screen.getByRole('button', { name: /book data source/i })).toBeInTheDocument()
    })

    it('shows genres without the credit for a Google-only book', async () => {
      backend['POST book-import'] = () => ok({ ...gatsbyDetail, hardcover_url: null })
      await openGatsby()
      expect(screen.getByText('Fiction')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /book data source/i })).not.toBeInTheDocument()
    })
  })

  describe('Author', () => {
    it('shows the name, tagline and bio', async () => {
      await openGatsby()
      expect(screen.getByText('Francis Scott Fitzgerald')).toBeInTheDocument()
      expect(screen.getByText('American novelist')).toBeInTheDocument()
      expect(screen.getByText(/Francis Scott Key Fitzgerald/)).toBeInTheDocument()
    })

    it('hides the photo when it fails to load', async () => {
      await openGatsby()
      const photo = screen.getByRole('img', { name: 'Francis Scott Fitzgerald' })
      expect(photo).toHaveAttribute('src', 'https://example.com/fitzgerald.jpg')
      await act(async () => { fireEvent.error(photo) })
      expect(screen.queryByRole('img', { name: 'Francis Scott Fitzgerald' })).not.toBeInTheDocument()
    })

    it.each([
      ['there are no authors', []],
      ['only the name is known', [{ ...fitzgerald, description: null, bio: null, image_url: null, top_books: [] }]],
    ])('hides the author sections when %s', async (_, authors) => {
      backend['POST book-import'] = () => ok({ ...gatsbyDetail, authors })
      await openGatsby()
      expect(screen.queryByText(/about the author/i)).not.toBeInTheDocument()
      expect(screen.queryByText(/more by/i)).not.toBeInTheDocument()
    })

    it('opens one of the author\'s other books, importing it when needed', async () => {
      await openGatsby()
      expect(screen.getByText('More by Francis Scott Fitzgerald')).toBeInTheDocument()
      await click(screen.getByText('Tender Is the Night'))
      expect(mockSupabase.functions.invoke).toHaveBeenCalledWith(
        'book-import', { method: 'POST', body: { hardcover_book_id: 101 } }
      )
    })

    it('opens one that is in the library without importing it', async () => {
      const authors = [{ ...fitzgerald, top_books: [{ ...tenderTopBook, book_id: 50 }] }]
      backend['POST book-import'] = () => ok({ ...gatsbyDetail, authors })
      await openGatsby()
      await click(screen.getByText('Tender Is the Night'))
      expect(calls('book-detail')).toEqual(['GET book-detail?id=50'])
      expect(calls('book-import')).toHaveLength(1)
    })
  })

  describe('Like', () => {
    const likeButton = () => screen.getByRole('button', { name: /like this book/i })

    it('loads the like status of the imported book', async () => {
      backend['GET like'] = () => ok({ success: true, liked: true })
      await openGatsby()
      expect(calls('like')).toEqual(['GET like?book_id=42'])
      expect(likeButton()).toHaveAttribute('aria-pressed', 'true')
    })

    it('is disabled while the book is being imported', async () => {
      backend['POST book-import'] = () => new Promise(() => {})
      await openGatsby()
      expect(likeButton()).toBeDisabled()
    })

    it('toggles the like', async () => {
      await openGatsby()
      await click(likeButton())
      expect(mockSupabase.functions.invoke).toHaveBeenCalledWith('like', { method: 'POST', body: { book_id: 42 } })
      expect(likeButton()).toHaveAttribute('aria-pressed', 'true')
    })

    it.each([
      ['fails', () => fail()],
      ['throws', () => { throw new Error('network error') }],
    ])('reverts when the request %s', async (_, handler) => {
      backend['POST like'] = handler
      await openGatsby()
      await click(likeButton())
      expect(likeButton()).toHaveAttribute('aria-pressed', 'false')
    })

    it('resets when another book is opened', async () => {
      backend['GET book-search'] = () => ok({ results: [gatsbyResult, orwellResult], next_cursor: null })
      backend['GET like'] = () => ok({ success: true, liked: calls('like').length === 1 })
      await openGatsby()
      expect(likeButton()).toHaveAttribute('aria-pressed', 'true')
      await click(screen.getByText('1984'))
      expect(likeButton()).toHaveAttribute('aria-pressed', 'false')
    })
  })

  describe('Shelf', () => {
    const shelfButton = () => screen.getByRole('button', { name: /add to shelf|shelf:/i })
    const option = (name: RegExp) => within(screen.getByRole('listbox')).getByRole('option', { name })

    it.each([
      ['session', true],
      ['manual', false],
    ] as const)('for a %s entry, shows the "Read with Kluvs" badge: %s', async (source, shown) => {
      await renderPage([shelfEntry({ source })])
      await click(screen.getByText('The Great Gatsby'))
      // One on the grid cover, one in the panel
      expect(screen.queryAllByLabelText(/read with kluvs/i)).toHaveLength(shown ? 2 : 0)
    })

    it('does not match a shelf entry by its Google ID', async () => {
      backend['POST book-import'] = () => ok({
        ...gatsbyDetail, book: { ...savedGatsby, external_google_id: 'vol-1' },
      })
      backend['GET shelf'] = endpoint => endpoint.includes('book_id=')
        ? ok({ success: true, shelf: 'read' })
        : ok({ success: true, shelves: [shelfEntry({ source: 'session', book: { ...savedGatsby, id: 9, external_google_id: 'vol-1' } })] })
      await openGatsby()
      expect(screen.queryByLabelText(/with kluvs/i)).not.toBeInTheDocument()
    })

    it('loads and shows the current shelf', async () => {
      backend['GET shelf'] = endpoint => endpoint.includes('book_id=')
        ? ok({ success: true, shelf: 'read' })
        : ok({ success: true, shelves: [] })
      await openGatsby()
      expect(calls('shelf')).toContain('GET shelf?book_id=42')
      expect(shelfButton()).toHaveAccessibleName(/shelf: read/i)

      await click(shelfButton())
      expect(option(/^read$/i)).toHaveAttribute('aria-selected', 'true')
      expect(option(/none/i)).toHaveAttribute('aria-selected', 'false')
    })

    it('saves the picked shelf and adds the book to My Shelf', async () => {
      await openGatsby()
      await click(shelfButton())
      await click(option(/not finished/i))

      expect(mockSupabase.functions.invoke).toHaveBeenCalledWith(
        'shelf', { method: 'POST', body: { book_id: 42, shelf: 'not_finished' } }
      )
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
      expect(shelfButton()).toHaveAccessibleName(/shelf: not finished/i)

      await click(screen.getByRole('button', { name: /^close$/i }))
      await click(screen.getByRole('button', { name: /back to my shelf/i }))
      expect(screen.getByText('The Great Gatsby')).toBeInTheDocument()
    })

    it('removes the book from its shelf with None', async () => {
      await renderPage([shelfEntry()])
      await click(screen.getByText('The Great Gatsby'))
      await click(shelfButton())
      await click(option(/none/i))
      expect(calls('shelf')).toContain('DELETE shelf?book_id=42')
      expect(shelfButton()).toHaveAccessibleName(/add to shelf/i)
    })

    it.each([
      ['saving', 'POST shelf', /want to read/i],
      ['removing', 'DELETE shelf', /none/i],
    ])('reverts when %s fails', async (_, operation, name) => {
      backend[operation] = () => fail()
      await renderPage([shelfEntry()])
      await click(screen.getByText('The Great Gatsby'))
      await click(shelfButton())
      await click(option(name))
      expect(shelfButton()).toHaveAccessibleName(/shelf: read/i)
    })
  })

  describe('Too many requests', () => {
    it('says so when searching', async () => {
      backend['GET book-search'] = () => tooMany()
      await renderPage()
      await searchFor('classics')
      expect(screen.getByText('Too many requests, try again later')).toBeInTheDocument()
    })

    it('says so when opening a book that has to be imported', async () => {
      backend['POST book-import'] = () => tooMany()
      await renderPage()
      await searchFor('gatsby')
      await click(screen.getByText('The Great Gatsby'))
      expect(screen.getByText('Too many requests, try again later')).toBeInTheDocument()
    })
  })

  describe('Infinite scroll and back-to-top', () => {
    // jsdom has no layout, so the page always counts as scrolled to the bottom
    const scroll = () => act(async () => {
      fireEvent.scroll(window)
      await vi.advanceTimersByTimeAsync(0)
    })

    it('loads the next page with the cursor, without repeating books', async () => {
      backend['GET book-search'] = endpoint => endpoint.includes('cursor=page-2')
        ? ok({ results: [gatsbyResult, orwellResult], next_cursor: null })
        : ok({ results: [gatsbyResult], next_cursor: 'page-2' })
      await renderPage()
      await searchFor('classics')
      await scroll()

      expect(calls('book-search')).toEqual([
        'GET book-search?q=classics&limit=12',
        'GET book-search?q=classics&limit=12&cursor=page-2',
      ])
      expect(screen.getAllByText('The Great Gatsby')).toHaveLength(1)
      expect(screen.getByText('1984')).toBeInTheDocument()

      await scroll()
      expect(calls('book-search')).toHaveLength(2)
    })

    it('loads more by itself when the results do not fill the screen', async () => {
      backend['GET book-search'] = endpoint => endpoint.includes('cursor=')
        ? ok({ results: [orwellResult], next_cursor: null })
        : ok({ results: [gatsbyResult], next_cursor: 'page-2' })
      await renderPage()
      await searchFor('classics')
      await act(async () => { await vi.advanceTimersByTimeAsync(100) })
      expect(screen.getByText('1984')).toBeInTheDocument()
    })

    it('keeps the results when loading more fails, and loads more again only on Retry', async () => {
      let failing = true
      backend['GET book-search'] = endpoint => {
        if (!endpoint.includes('cursor=')) return ok({ results: [gatsbyResult], next_cursor: 'page-2' })
        return failing ? tooMany() : ok({ results: [orwellResult], next_cursor: null })
      }
      await renderPage()
      await searchFor('classics')
      await scroll()
      expect(screen.getByText('The Great Gatsby')).toBeInTheDocument()
      expect(screen.queryByText(/search failed/i)).not.toBeInTheDocument()
      expect(screen.getByText('Too many requests, try again later')).toBeInTheDocument()

      await scroll()
      expect(calls('book-search')).toHaveLength(2)

      failing = false
      await click(screen.getByRole('button', { name: 'Retry' }))
      expect(calls('book-search')[2]).toContain('cursor=page-2')
      expect(screen.getByText('The Great Gatsby')).toBeInTheDocument()
      expect(screen.getByText('1984')).toBeInTheDocument()
      expect(screen.queryByText('Too many requests, try again later')).not.toBeInTheDocument()
    })

    it('calls window.scrollTo when back-to-top button is clicked', async () => {
      const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
      await renderPage()
      await click(screen.getByRole('button', { name: /back to top/i }))
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })
      scrollToSpy.mockRestore()
    })

    it('shows back-to-top button as visible after scrolling past 400px', async () => {
      await renderPage()
      Object.defineProperty(window, 'scrollY', { value: 500, configurable: true })
      await scroll()
      expect(screen.getByRole('button', { name: /back to top/i })).toHaveClass('opacity-100')
      Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    })
  })
})
