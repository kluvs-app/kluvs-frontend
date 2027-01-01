import { useState, useRef, useCallback, useEffect } from 'react'
import { invokeFunction } from '../supabase'
import { bookErrorMessage, bookRefKey, loadBookDetail, MAX_QUERY_LENGTH, searchBooks } from '../services/books'
import type { BookRef } from '../services/books'
import { displayLanguage } from '../utils/language'
import type {
  AuthorTopBook, Book, BookDetail, BookSearchResult, LikeStatusResponse, LikeToggleResponse,
  ShelfAssignResponse, ShelfEntry, ShelfListResponse, ShelfSingleResponse, ShelfValue,
} from '../types'
import KluvsSpinner from '../components/KluvsSpinner'
import { useMobileTopBar } from '../contexts/MobileTopBarContext'
import BookCard from '../components/BookCard'
import HardcoverCredit from '../components/HardcoverCredit'
import ClampedText from '../components/ui/ClampedText'
import CoverSlot from '../components/ui/CoverSlot'
import KluvsReadBadge from '../components/KluvsReadBadge'
import { SHELF_SECTIONS } from '../constants/shelves'
import { isKnownShelf } from '../utils/enums'
import Button from '../components/ui/Button'
import EmptyState from '../components/ui/EmptyState'
import ErrorState from '../components/ui/ErrorState'
import { useAuth } from '../contexts/AuthContext'
import ShelfPill from '../components/ShelfPill'
import Icon from '../components/ui/Icon'

// ── Sub-components ────────────────────────────────────────────────────────────

function Shimmer({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div style={style} className={`bg-[var(--color-bg-elevated)] rounded animate-pulse ${className}`} />
}

// ── Pills ─────────────────────────────────────────────────────────────────────

function LikePill({ liked, onClick, disabled }: {
  liked: boolean
  onClick?: () => void
  disabled?: boolean
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={liked ? 'Unlike this book' : 'Like this book'}
      aria-pressed={liked}
      className={`flex items-center justify-center w-9 h-9 rounded-full border shrink-0 transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
        liked
          ? 'border-primary text-primary'
          : 'border-[var(--color-divider)] text-[var(--color-text-secondary)] hover:border-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
      }`}
    >
      <Icon name={liked ? 'ic_like' : 'ic_like_outlined'} size={16} />
    </button>
  )
}

// ── Grid ──────────────────────────────────────────────────────────────────────

function BookGrid({ search, children }: { search?: boolean; children: React.ReactNode }) {
  return (
    <div className={`grid grid-cols-4 ${search ? 'lg:grid-cols-6' : 'lg:grid-cols-8'} gap-x-2.5 gap-y-5 lg:gap-x-4 lg:gap-y-7`}>
      {children}
    </div>
  )
}

function GridShimmer({ search, count }: { search?: boolean; count: number }) {
  return (
    <div className={`grid grid-cols-4 ${search ? 'lg:grid-cols-6' : 'lg:grid-cols-8'} gap-x-2.5 gap-y-5 lg:gap-x-4 lg:gap-y-7`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Shimmer className="w-full aspect-[2/3] rounded-sm" />
          <Shimmer className="h-2.5 w-4/5" />
          <Shimmer className="h-2.5 w-1/2" />
        </div>
      ))}
    </div>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function BooksPage() {
  const { isOnline } = useAuth()
  const [view, setView]                 = useState<'shelf' | 'search'>('shelf')
  const [query, setQuery]               = useState('')
  const [results, setResults]           = useState<BookSearchResult[]>([])
  const [searching, setSearching]       = useState(false)
  const [searchError, setSearchError]   = useState('')
  const [selectedBook, setSelectedBook]   = useState<Book | null>(null)
  const [selectedRef, setSelectedRef]     = useState<BookRef | null>(null)
  const [detail, setDetail]               = useState<BookDetail | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [detailError, setDetailError]     = useState('')
  const [authorPhotoFailed, setAuthorPhotoFailed] = useState(false)
  const [bioExpanded, setBioExpanded] = useState(false)
  const [liked, setLiked]           = useState(false)
  const [shelf, setShelf]           = useState<ShelfValue | null>(null)
  const [shelvedBooks, setShelvedBooks]     = useState<ShelfEntry[]>([])
  const [loadingShelves, setLoadingShelves] = useState(true)
  const [shelvesError, setShelvesError]     = useState('')
  const [nextCursor, setNextCursor]         = useState<string | null>(null)
  const [loadingMore, setLoadingMore]       = useState(false)
  const [loadMoreError, setLoadMoreError]   = useState('')
  const [showBackToTop, setShowBackToTop]   = useState(false)

  const PAGE_SIZE = 12

  const debounceRef    = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Only the latest search, and the latest opened book, may update the page
  const searchRequest  = useRef(0)
  const detailRequest  = useRef(0)
  const searchInputRef = useRef<HTMLInputElement>(null)
  // Scroll state ref — always current, readable synchronously inside event handlers
  const scrollStateRef = useRef<{ nextCursor: string | null; loadingMore: boolean; query: string }>(
    { nextCursor: null, loadingMore: false, query: '' }
  )

  const { setTopBar, resetTopBar } = useMobileTopBar()

  // Focus the search input once it slides into view
  useEffect(() => {
    if (view === 'search') searchInputRef.current?.focus()
  }, [view])

  // Fetch shelved books on mount — "My Shelf" is the default view
  const loadShelves = useCallback(() => {
    setLoadingShelves(true)
    setShelvesError('')
    invokeFunction<ShelfListResponse>('shelf', { method: 'GET' })
      .then(({ data, error }) => {
        if (error) throw error
        setShelvedBooks((data?.shelves ?? []).filter(e => isKnownShelf(e.shelf)))
      })
      .catch(() => setShelvesError('Could not load shelves.'))
      .finally(() => setLoadingShelves(false))
  }, [])

  useEffect(() => { loadShelves() }, [loadShelves])

  const search = useCallback(async (q: string, cursor: string | null = null) => {
    const request = ++searchRequest.current
    if (!q.trim()) { setResults([]); setNextCursor(null); return }
    if (cursor) setLoadingMore(true)
    else setSearching(true)
    setSearchError('')
    setLoadMoreError('')
    try {
      const page = await searchBooks(q, PAGE_SIZE, cursor)
      if (request !== searchRequest.current) return
      setResults(prev => {
        if (!cursor) return page.results
        // The same book can come back on a later page
        const seen = new Set(prev.map(bookRefKey))
        const added = page.results.filter(r => !seen.has(bookRefKey(r)))
        return added.length > 0 ? [...prev, ...added] : prev
      })
      setNextCursor(page.next_cursor)
    } catch (err: unknown) {
      if (request !== searchRequest.current) return
      if (cursor) {
        // Keeps the cursor, so Retry picks up from the same page
        setLoadMoreError(bookErrorMessage(err, 'Could not load more books. Please try again.'))
        return
      }
      setSearchError(bookErrorMessage(err, 'Search failed. Please try again.'))
      setResults([])
      setNextCursor(null)
    } finally {
      if (request === searchRequest.current) {
        setSearching(false)
        setLoadingMore(false)
      }
    }
  }, [])

  // Keep scroll state ref always current so the handler never reads stale closures
  // After a failed page only Retry loads more, so scrolling can't keep repeating the request
  scrollStateRef.current = { nextCursor: loadMoreError ? null : nextCursor, loadingMore, query }

  // Scroll listener — infinite load + back-to-top visibility
  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 400)

      if (view !== 'search') return
      const { nextCursor, loadingMore, query } = scrollStateRef.current
      if (!nextCursor || loadingMore) return
      const distanceFromBottom =
        document.documentElement.scrollHeight - window.scrollY - window.innerHeight
      if (distanceFromBottom < 400) {
        scrollStateRef.current.loadingMore = true // immediate guard against double-fire
        search(query, nextCursor)
      }
    }

    // Check after every page too: with junk results dropped, one may not fill the screen
    const t = setTimeout(handleScroll, 100)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      clearTimeout(t)
      window.removeEventListener('scroll', handleScroll)
    }
  }, [view, search, results])

  // Drops the pending and in-flight searches, whose cursor belongs to the previous query
  const cancelSearch = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    searchRequest.current++
    setSearching(false)
    setLoadingMore(false)
    setNextCursor(null)
    setSearchError('')
    setLoadMoreError('')
  }

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    cancelSearch()
    setQuery(val)
    debounceRef.current = setTimeout(() => search(val), 400)
  }

  const clearQuery = () => {
    cancelSearch()
    setQuery('')
    setResults([])
    searchInputRef.current?.focus()
  }

  const goToSearch = () => setView('search')
  const backFromSearch = () => {
    cancelSearch()
    setView('shelf')
    setQuery('')
    setResults([])
  }

  const loadLikeAndShelf = (bookId: number, request: number) => {
    // Failures are ignored: the pills keep their default state and still work
    invokeFunction<LikeStatusResponse>('like?book_id=' + bookId, { method: 'GET' })
      .then(({ data, error }) => {
        if (request === detailRequest.current && !error && data) setLiked(data.liked)
      }).catch(() => {})
    invokeFunction<ShelfSingleResponse>('shelf?book_id=' + bookId, { method: 'GET' })
      .then(({ data, error }) => {
        if (request === detailRequest.current && !error && data) setShelf(data.shelf)
      }).catch(() => {})
  }

  const loadDetail = async (ref: BookRef) => {
    const request = ++detailRequest.current
    setLoadingDetail(true)
    setDetailError('')
    if (ref.book_id != null) loadLikeAndShelf(ref.book_id, request)
    try {
      const loaded = await loadBookDetail(ref)
      const bookId = loaded.book.id ?? null
      if (ref.book_id == null) {
        // Now in the library: opening it again needs no import
        const key = bookRefKey(ref)
        setResults(prev => prev.map(r => bookRefKey(r) === key ? { ...r, book_id: bookId } : r))
      }
      if (request !== detailRequest.current) return
      setDetail(loaded)
      // A merged book comes back under another ID, so use this one from here on
      setSelectedBook(loaded.book)
      if (ref.book_id == null && bookId != null) loadLikeAndShelf(bookId, request)
    } catch (err: unknown) {
      if (request === detailRequest.current) setDetailError(bookErrorMessage(err, 'Could not load this book. Please try again.'))
    } finally {
      if (request === detailRequest.current) setLoadingDetail(false)
    }
  }

  /** Opens the panel with what the list already knows about the book, then loads the rest. */
  const openBook = (ref: BookRef, preview: Book) => {
    if (selectedRef && bookRefKey(ref) === bookRefKey(selectedRef)) return
    setSelectedRef(ref)
    setSelectedBook(preview)
    setDetail(null)
    setAuthorPhotoFailed(false)
    setBioExpanded(false)
    setLiked(false)
    setShelf(null)
    loadDetail(ref)
  }

  const openShelvedBook = (book: Book) =>
    openBook({ book_id: book.id ?? null, hardcover_book_id: null, google_volume_id: null }, book)

  const openSearchResult = (result: BookSearchResult) =>
    openBook(result, {
      id: result.book_id,
      title: result.title,
      subtitle: result.subtitle,
      author: result.authors.join(', '),
      year: result.release_year,
      page_count: result.pages,
      image_url: result.cover_url,
    })

  const openTopBook = (topBook: AuthorTopBook, author: string) =>
    openBook(topBook, {
      id: topBook.book_id,
      title: topBook.title,
      author,
      year: topBook.release_year,
      image_url: topBook.cover_url,
    })

  const handleToggleLike = () => {
    if (!selectedBook?.id) return
    const bookId = selectedBook.id
    const prevLiked = liked
    setLiked(!prevLiked)
    invokeFunction<LikeToggleResponse>('like', {
      method: 'POST',
      body: { book_id: bookId },
    }).then(({ data, error }) => {
      if (!error && data) {
        setLiked(data.liked)
      } else {
        setLiked(prevLiked)
      }
    }).catch(() => {
      setLiked(prevLiked)
    })
  }

  const handleShelfChange = (value: ShelfValue | null) => {
    if (!selectedBook?.id) return
    const bookId = selectedBook.id
    const prevShelf = shelf
    const prevShelvedBooks = shelvedBooks

    setShelf(value)

    // Optimistically sync the shelves panel
    if (value === null) {
      setShelvedBooks(prev => prev.filter(e => e.book.id !== bookId))
    } else {
      setShelvedBooks(prev => {
        const idx = prev.findIndex(e => e.book.id === bookId)
        const now = new Date().toISOString()
        // Mirrors the backend: finished_at is set when a book moves to 'read' and cleared when it leaves.
        const finished_at = value === 'read' ? (idx >= 0 && prev[idx].shelf === 'read' ? prev[idx].finished_at : now) : null
        const entry: ShelfEntry = { shelf: value, updated_at: now, finished_at, source: 'manual', book: selectedBook }
        if (idx >= 0) return prev.map((e, i) => i === idx ? entry : e)
        return [...prev, entry]
      })
    }

    if (value === null) {
      invokeFunction<ShelfSingleResponse>('shelf?book_id=' + bookId, { method: 'DELETE' })
        .then(({ error }) => {
          if (error) { setShelf(prevShelf); setShelvedBooks(prevShelvedBooks) }
        }).catch(() => {
          setShelf(prevShelf)
          setShelvedBooks(prevShelvedBooks)
        })
    } else {
      invokeFunction<ShelfAssignResponse>('shelf', {
        method: 'POST',
        body: { book_id: bookId, shelf: value },
      }).then(({ data, error }) => {
        if (!error && data) {
          setShelf(data.shelf)
        } else {
          setShelf(prevShelf)
          setShelvedBooks(prevShelvedBooks)
        }
      }).catch(() => {
        setShelf(prevShelf)
        setShelvedBooks(prevShelvedBooks)
      })
    }
  }

  const closeDetail = () => {
    detailRequest.current++
    setSelectedBook(null)
    setSelectedRef(null)
  }

  // Drive the global mobile top bar while the detail overlay is open
  useEffect(() => {
    if (selectedBook) {
      setTopBar({ title: 'Book', backLabel: view === 'search' ? 'Search' : 'My Shelf', onBack: closeDetail })
    } else {
      resetTopBar()
    }
    return resetTopBar
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBook, view])

  // ── Derived display values ─────────────────────────────────────────────────
  const title        = selectedBook?.title ?? ''
  const subtitle     = selectedBook?.subtitle
  const year         = selectedBook?.year?.toString()
  const pages        = selectedBook?.page_count?.toLocaleString()
  const description  = selectedBook?.description
  const edition      = detail?.default_edition
  const publisher    = edition?.publisher
  const isbn         = edition?.isbn_13 ?? edition?.isbn_10 ?? selectedBook?.isbn
  const genres       = (detail?.genres ?? []).slice(0, 5)
  const hardcoverUrl = detail?.hardcover_url
  const author       = detail?.authors[0]
  const authorName   = author?.name ?? selectedBook?.author.split(',')[0] ?? ''
  const topBooks     = author?.top_books ?? []
  // A name alone would only repeat the line under the title
  const hasAuthorInfo = !!(author?.description || author?.bio || author?.image_url)

  const metaItems = [year, pages && `${pages} pages`, publisher].filter((v): v is string => !!v)

  const selectedEntry = shelvedBooks.find(e => selectedBook?.id != null && e.book.id === selectedBook.id)
  const kluvsBadgeLabel = selectedEntry?.source === 'session'
    ? (shelf === 'currently_reading' ? 'Reading with Kluvs' : shelf === 'read' ? 'Read with Kluvs' : null)
    : null

  const metaRows = [
    { label: 'Published', value: year },
    { label: 'Pages',     value: pages },
    { label: 'Publisher', value: publisher },
    { label: 'ISBN',      value: isbn, mono: true as const },
    { label: 'Language',  value: displayLanguage(edition?.language) },
    { label: 'Edition',   value: selectedBook?.edition },
  ].filter(m => m.value)

  const hasShelvedBooks = shelvedBooks.length > 0

  return (
    <div className="relative">

      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div className="relative px-[22px] lg:px-10 pt-7 lg:pt-9 pb-6 min-h-[78px] lg:min-h-[86px]">

        {/* My Shelf header */}
        <div className={`flex items-start justify-between gap-4 transition-opacity duration-[180ms] ${view === 'search' ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
          <div>
            <span className="t-eyebrow block text-[var(--color-text-secondary)] mb-2">
              Library
            </span>
            <h1 className="t-headline-s lg:t-headline-l text-[var(--color-text-primary)]">
              My Shelf
            </h1>
          </div>
          <button
            onClick={goToSearch}
            aria-label="Search for a book"
            className="flex items-center justify-center w-10 h-10 shrink-0 rounded-btn border border-[var(--color-divider)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:border-[var(--color-text-secondary)] transition-colors"
          >
            <Icon name="ic_search" size={18} />
          </button>
        </div>

        {/* Search header — slides/fades in from the search button's position */}
        <div
          className={`absolute inset-x-[22px] lg:inset-x-10 top-7 lg:top-9 flex items-center gap-3 origin-right transition-all duration-[180ms] ease-out ${
            view === 'search' ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-0 pointer-events-none'
          }`}
        >
          <button
            onClick={backFromSearch}
            aria-label="Back to My Shelf"
            className="flex items-center justify-center w-10 h-10 shrink-0 rounded-btn text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors -ml-2"
          >
            <Icon name="ic_back" size={18} />
          </button>
          <div className="relative flex-1 group">
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={handleQueryChange}
              maxLength={MAX_QUERY_LENGTH}
              placeholder="Search by title or author…"
              className="t-body-m w-full bg-[var(--color-input-bg)] border border-[var(--color-input-border)] rounded-input px-4 py-2.5 pr-10 text-[var(--color-text-primary)] placeholder-[var(--color-text-secondary)] focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors"
              aria-label="Search for a book"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2 text-[var(--color-text-secondary)] group-focus-within:text-primary transition-colors">
              {searching && <KluvsSpinner size={16} aria-label="Searching" />}
              {query ? (
                <button
                  type="button"
                  onClick={clearQuery}
                  aria-label="Clear search"
                  className="flex items-center justify-center hover:text-[var(--color-text-primary)] transition-colors"
                >
                  <Icon name="ic_close" size={16} />
                </button>
              ) : (
                !searching && (
                  <Icon name="ic_search" size={16} />
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Body ──────────────────────────────────────────────────────────── */}
      <div className="px-[22px] lg:px-10 pb-12 lg:pb-16">
        {view === 'shelf' && (
          <>
            {loadingShelves && (
              <div className="space-y-9">
                {[1, 2].map(i => (
                  <div key={i}>
                    <Shimmer className="h-3 w-24 mb-4" />
                    <GridShimmer count={i === 1 ? 4 : 7} />
                  </div>
                ))}
              </div>
            )}

            {!loadingShelves && shelvesError && (
              <ErrorState message={shelvesError} isNoConnection={!isOnline} onRetry={loadShelves} />
            )}

            {!loadingShelves && !shelvesError && !hasShelvedBooks && (
              <EmptyState
                heading="Nothing shelved yet."
                body="Search for a book and add it to Want to Read, Read, or Not Finished, and it'll show up here."
                illustration="empty-shelf"
                action={<Button variant="primary" onClick={goToSearch}>Search for a book</Button>}
              />
            )}

            {!loadingShelves && !shelvesError && hasShelvedBooks && (
              <div className="space-y-9 lg:space-y-12">
                {SHELF_SECTIONS.map(({ value, label }) => {
                  const entries = shelvedBooks.filter(e => e.shelf === value)
                  if (!entries.length) return null
                  const kluvsBadge = { label: value === 'currently_reading' ? 'Reading with Kluvs' : 'Read with Kluvs' }
                  return (
                    <div key={value}>
                      <div className="flex items-baseline gap-2 mb-4">
                        <span className="t-eyebrow text-[var(--color-text-secondary)]">
                          {label}
                        </span>
                        <span className="t-fine-print text-[var(--color-text-meta)] tabular-nums">{entries.length}</span>
                      </div>
                      <BookGrid>
                        {entries.map(({ book, source }) => (
                          <BookCard
                            key={book.id}
                            title={book.title}
                            year={book.year}
                            imageUrl={book.image_url}
                            onClick={() => openShelvedBook(book)}
                            badge={source === 'session' ? kluvsBadge : undefined}
                          />
                        ))}
                      </BookGrid>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}

        {view === 'search' && (
          <>
            {searchError && (
              <ErrorState message={searchError} isNoConnection={!isOnline} onRetry={() => search(query)} />
            )}

            {!query.trim() && (
              <EmptyState
                heading="Start typing."
                body="Find a book by title or author. We'll pull the cover, the blurb, and a note on the author."
                illustration="book-search"
              />
            )}

            {query.trim() && searching && results.length === 0 && (
              <GridShimmer search count={PAGE_SIZE} />
            )}

            {query.trim() && !searching && results.length === 0 && !searchError && (
              // Text only, by design (design-system/docs/states.md)
              <EmptyState
                heading="No matches."
                body={`No books found for "${query}". Try a different title or author.`}
              />
            )}

            {results.length > 0 && (
              <>
                <BookGrid search>
                  {results.map(result => (
                    <BookCard
                      key={bookRefKey(result)}
                      title={result.title}
                      year={result.release_year}
                      author={result.authors.join(', ')}
                      imageUrl={result.cover_url}
                      onClick={() => openSearchResult(result)}
                    />
                  ))}
                </BookGrid>
                {loadingMore && <div className="mt-5"><GridShimmer search count={PAGE_SIZE} /></div>}
                {loadMoreError && (
                  <ErrorState message={loadMoreError} isNoConnection={!isOnline} onRetry={() => search(query, nextCursor)} compact inline />
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* ── Detail overlay ────────────────────────────────────────────────── */}
      {selectedBook && (
        <div className="fixed inset-x-0 top-14 bottom-0 lg:inset-0 z-50 lg:flex lg:justify-end">
          {/* Scrim — desktop only, grid stays visible behind it */}
          <div
            className="hidden lg:block absolute inset-0 bg-black/50"
            onClick={closeDetail}
            aria-hidden="true"
          />

          <div className="relative w-full h-full lg:w-[600px] lg:h-full bg-[var(--color-bg)] lg:border-l lg:border-[var(--color-divider)] overflow-y-auto">

            {/* Panel header — desktop only; mobile uses the global top bar */}
            <div className="hidden lg:flex items-center justify-between px-5 lg:px-12 pt-5 lg:pt-6 pb-2">
              <span className="t-eyebrow text-primary">
                Book
              </span>

              <button
                onClick={closeDetail}
                aria-label="Close"
                className="flex w-8 h-8 items-center justify-center rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)] transition-colors"
              >
                <Icon name="ic_close" size={18} />
              </button>
            </div>

            {/* Panel body */}
            <div className="px-5 lg:px-12 pb-12 pt-5 lg:pt-2">

              <div className="flex items-start gap-4 sm:gap-6 mb-5">
                <CoverSlot
                  imageUrl={selectedBook.image_url}
                  alt={title}
                  shadow
                  className="w-[120px] sm:w-[148px] aspect-[2/3]"
                />

                <div className="flex-1 min-w-0">
                  <h2 className="t-title-l t-feature text-[var(--color-text-primary)] text-pretty break-words mb-1.5 sm:t-headline-s">
                    {title}
                  </h2>

                  {subtitle && (
                    <p className="t-title-s text-[var(--color-text-secondary)] mb-1.5">
                      {subtitle}
                    </p>
                  )}

                  <p className="t-body-m text-[var(--color-text-secondary)] mb-4">
                    {[selectedBook.author, ...metaItems].filter(Boolean).join(' · ')}
                  </p>

                  {/* Genres. Hardcover's terms ask for the credit wherever theirs are shown. */}
                  {loadingDetail ? (
                    <div className="flex gap-2">
                      <Shimmer className="h-6 w-20 rounded-full" />
                      <Shimmer className="h-6 w-16 rounded-full" />
                    </div>
                  ) : (genres.length > 0 || hardcoverUrl) && (
                    <div className="flex flex-wrap items-center gap-2">
                      {genres.map(genre => (
                        <span key={genre} className="t-fine-print px-[11px] py-[5px] rounded-full border border-[var(--color-divider)] text-[var(--color-text-secondary)] max-w-full truncate">
                          {genre}
                        </span>
                      ))}
                      {hardcoverUrl && <HardcoverCredit url={hardcoverUrl} />}
                    </div>
                  )}
                </div>
              </div>

              {/* Pill row */}
              <div className="flex items-center gap-2.5 mb-7">
                <LikePill liked={liked} onClick={selectedBook?.id ? handleToggleLike : undefined} disabled={!selectedBook?.id} />
                <ShelfPill shelf={shelf} onShelfChange={handleShelfChange} disabled={!selectedBook?.id} />
                {kluvsBadgeLabel && <KluvsReadBadge label={kluvsBadgeLabel} />}
              </div>

              <hr className="border-[var(--color-divider)] mb-6" />

              {detailError && selectedRef ? (
                <ErrorState message={detailError} isNoConnection={!isOnline} onRetry={() => loadDetail(selectedRef)} compact inline />
              ) : (<>
              {/* About */}
              <section className="mb-6">
                <span className="t-eyebrow block text-[var(--color-text-secondary)] mb-3">
                  About
                </span>
                {loadingDetail && !description ? (
                  <div className="space-y-2">
                    {[100, 90, 95, 85, 70].map(w => (
                      <Shimmer key={w} className="h-4" style={{ width: `${w}%` }} />
                    ))}
                  </div>
                ) : description ? (
                  <p className="t-body-m leading-[1.7] text-[var(--color-text-primary)] whitespace-pre-line break-words">
                    {description}
                  </p>
                ) : (
                  <p className="t-caption t-feature text-[var(--color-text-secondary)]">No description available.</p>
                )}
              </section>

              {/* Details */}
              {(metaRows.length > 0 || loadingDetail) && (
                <>
                  <hr className="border-[var(--color-divider)] mb-6" />
                  <section className="mb-6">
                    <span className="t-eyebrow block text-[var(--color-text-secondary)] mb-2">
                      Details
                    </span>
                    {loadingDetail && metaRows.length === 0 ? (
                      <div className="divide-y divide-[var(--color-divider)]">
                        {[160, 112, 192, 256].map(w => (
                          <div key={w} className="flex gap-6 py-[12px]">
                            <Shimmer className="h-4 shrink-0" style={{ width: 90 }} />
                            <Shimmer className="h-4" style={{ width: Math.min(w, 140) }} />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <dl className="divide-y divide-[var(--color-divider)]">
                        {metaRows.map(({ label, value, mono }) => (
                          <div key={label} className="flex gap-6 py-[12px]">
                            <dt className="t-caption text-[var(--color-text-secondary)] shrink-0" style={{ width: 90 }}>
                              {label}
                            </dt>
                            <dd className={`${mono ? 't-mono' : 't-caption'} text-[var(--color-text-primary)] break-words`}>
                              {value}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </section>
                </>
              )}

              {/* About the Author */}
              {(loadingDetail || hasAuthorInfo) && (
                <>
                  <hr className="border-[var(--color-divider)] mb-6" />
                  <section className="mb-6">
                    <span className="t-eyebrow block text-[var(--color-text-secondary)] mb-[14px]">
                      About the Author
                    </span>
                    {loadingDetail ? (
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-3">
                          <Shimmer className="h-12 w-12 rounded-full shrink-0" />
                          <Shimmer className="h-3.5 w-32" />
                        </div>
                        <Shimmer className="h-3.5 w-full" />
                        <Shimmer className="h-3.5 w-5/6" />
                        <Shimmer className="h-3.5 w-4/6" />
                      </div>
                    ) : author && (
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-3">
                          {author.image_url && !authorPhotoFailed && (
                            <img
                              src={author.image_url}
                              alt={author.name}
                              className="h-12 w-12 rounded-full object-cover shrink-0"
                              onError={() => setAuthorPhotoFailed(true)}
                            />
                          )}
                          <div className="min-w-0">
                            <p className="t-title-m text-[var(--color-text-primary)]">
                              {author.name}
                            </p>
                            {author.description && (
                              <span className="t-eyebrow block text-[var(--color-text-secondary)] mt-1">
                                {author.description}
                              </span>
                            )}
                          </div>
                        </div>
                        {author.bio && (
                          <div>
                            <ClampedText
                              text={author.bio}
                              expanded={bioExpanded}
                              onExpand={() => setBioExpanded(true)}
                              className="leading-[1.7]"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                </>
              )}

              {/* More by this author */}
              {(loadingDetail || topBooks.length > 0) && (
                <>
                  <hr className="border-[var(--color-divider)] mb-6" />
                  <section>
                    <span className="t-eyebrow block text-[var(--color-text-secondary)] mb-4">
                      More by {authorName}
                    </span>
                    <div className="flex gap-4 overflow-x-auto pb-2 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {loadingDetail
                        ? Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="flex flex-col gap-2 shrink-0 w-[80px]">
                              <Shimmer className="w-[80px] h-[116px] rounded-sm" />
                              <Shimmer className="h-3 w-4/5" />
                              <Shimmer className="h-3 w-1/2" />
                            </div>
                          ))
                        : topBooks.map(topBook => (
                            <BookCard
                              key={bookRefKey(topBook)}
                              title={topBook.title}
                              year={topBook.release_year}
                              imageUrl={topBook.cover_url}
                              onClick={() => openTopBook(topBook, authorName)}
                              compact
                            />
                          ))
                      }
                    </div>
                  </section>
                </>
              )}
              </>)}

            </div>
          </div>
        </div>
      )}

      {/* ── Back to top ───────────────────────────────────────────────────── */}
      <button
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Back to top"
        className={`fixed bottom-20 lg:bottom-8 left-1/2 -translate-x-1/2 z-40 flex items-center justify-center w-10 h-10 rounded-btn bg-[var(--color-bg-elevated)] border border-[var(--color-divider)] text-[var(--color-text-secondary)] shadow-lg hover:text-[var(--color-text-primary)] hover:border-[var(--color-text-secondary)] transition-all duration-[180ms] cursor-pointer ${
          showBackToTop ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
      >
        <Icon name="ic_chevron_up" />
      </button>

    </div>
  )
}
