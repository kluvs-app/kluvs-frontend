import { useState, useEffect, useRef, useCallback } from 'react'
import { bookErrorMessage, bookRefKey, loadBookDetail, MAX_QUERY_LENGTH, searchBooks } from '../services/books'
import type { Book, BookSearchResult } from '../types'
import KluvsSpinner from './KluvsSpinner'
import Icon from './ui/Icon'

const PAGE_SIZE = 10

interface BookSearchInputProps {
  /** Called with the picked book's Kluvs ID, and with null when the pick is cleared. */
  onSelect: (bookId: number | null) => void
  initialBook?: Book | null
  disabled?: boolean
}

export default function BookSearchInput({ onSelect, initialBook, disabled }: BookSearchInputProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<BookSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [importing, setImporting] = useState(false)
  const [selectedBook, setSelectedBook] = useState<Pick<Book, 'title' | 'author' | 'image_url'> | null>(initialBook ?? null)
  const [showDropdown, setShowDropdown] = useState(false)
  const [searchError, setSearchError] = useState('')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  // Only the latest search may update the results
  const searchRequest = useRef(0)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])

  // Close dropdown on outside click
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  const search = useCallback(async (q: string) => {
    const request = ++searchRequest.current
    if (!q.trim()) {
      setResults([])
      setShowDropdown(false)
      setSearching(false)
      return
    }
    setSearching(true)
    setSearchError('')
    try {
      const page = await searchBooks(q, PAGE_SIZE)
      if (request !== searchRequest.current) return
      setResults(page.results)
      setShowDropdown(true)
    } catch (err: unknown) {
      if (request !== searchRequest.current) return
      setSearchError(bookErrorMessage(err, 'Search failed. Please try again.'))
      setResults([])
    } finally {
      if (request === searchRequest.current) setSearching(false)
    }
  }, [])

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setQuery(val)
    setSearchError('')
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => search(val), 400)
  }

  const handleSelect = async (result: BookSearchResult) => {
    setShowDropdown(false)
    setQuery('')
    setSearchError('')
    // Show the book immediately so the UI responds right away
    setSelectedBook({ title: result.title, author: result.authors.join(', '), image_url: result.cover_url })
    if (result.book_id != null) {
      onSelect(result.book_id)
      return
    }

    setImporting(true)
    try {
      const { book } = await loadBookDetail(result)
      // The modal was closed meanwhile: don't pick a book the user can't see
      if (!mounted.current) return
      if (book.id == null) throw new Error('Imported book has no id')
      const bookId = book.id
      // Now in the library: picking it again needs no import
      setResults(prev => prev.map(r => r === result ? { ...r, book_id: bookId } : r))
      setSelectedBook(book)
      onSelect(bookId)
    } catch (err: unknown) {
      setSelectedBook(null)
      setSearchError(bookErrorMessage(err, 'Could not add this book. Please try again.'))
    } finally {
      setImporting(false)
    }
  }

  const handleClear = () => {
    setSelectedBook(null)
    setQuery('')
    setResults([])
    onSelect(null)
  }

  const isDisabled = disabled || importing

  return (
    <div ref={containerRef} className="relative">
      {selectedBook ? (
        <div className="flex items-center gap-3 bg-[var(--color-input-bg)] border border-[var(--color-input-border)] rounded-input px-4 py-3">
          {selectedBook.image_url && (
            <img
              src={selectedBook.image_url}
              alt={selectedBook.title}
              className="h-12 w-8 object-cover rounded flex-shrink-0"
            />
          )}
          <div className="flex-1 min-w-0">
            <p className="t-label text-[var(--color-text-primary)] truncate">{selectedBook.title}</p>
            <p className="t-body-m text-[var(--color-text-secondary)] truncate">{selectedBook.author}</p>
          </div>
          {!isDisabled && (
            <button
              type="button"
              onClick={handleClear}
              className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors flex-shrink-0"
              aria-label="Clear book selection"
            >
              <Icon name="ic_close" size={16} />
            </button>
          )}
        </div>
      ) : (
        <div className="relative">
          <input
            type="text"
            value={query}
            onChange={handleQueryChange}
            onFocus={() => results.length > 0 && setShowDropdown(true)}
            maxLength={MAX_QUERY_LENGTH}
            placeholder="Search by title or author..."
            className="t-body-m w-full bg-[var(--color-input-bg)] border border-[var(--color-input-border)] rounded-input px-4 py-[9px] text-[var(--color-text-primary)] placeholder-[var(--color-text-secondary)] focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors pr-10"
            disabled={isDisabled}
            aria-label="Search for a book"
            aria-autocomplete="list"
            aria-expanded={showDropdown}
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-primary">
            {searching || importing ? (
              <KluvsSpinner size={16} aria-label="Searching" />
            ) : (
              <Icon name="ic_search" size={16} />
            )}
          </div>
        </div>
      )}

      {searchError && (
        <p className="t-fine-print text-danger mt-1">{searchError}</p>
      )}

      {showDropdown && results.length > 0 && (
        <ul
          className="absolute z-50 w-full mt-1 bg-[var(--color-bg-raised)] border border-[var(--color-divider)] rounded-card shadow-lg max-h-72 overflow-y-auto"
          role="listbox"
          aria-label="Book search results"
        >
          {results.map(book => (
            <li key={bookRefKey(book)}>
              <button
                type="button"
                onClick={() => handleSelect(book)}
                className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[var(--color-bg-elevated)] transition-colors text-left"
                role="option"
                aria-selected={false}
              >
                {book.cover_url ? (
                  <img
                    src={book.cover_url}
                    alt={book.title}
                    className="h-12 w-8 object-cover rounded flex-shrink-0"
                  />
                ) : (
                  <div className="h-12 w-8 bg-[var(--color-bg-elevated)] rounded flex-shrink-0 flex items-center justify-center">
                    <Icon name="ic_book" size={16} className="text-[var(--color-text-secondary)]" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="t-label text-[var(--color-text-primary)] truncate">{book.title}</p>
                  <p className="t-body-m text-[var(--color-text-secondary)] truncate">{book.authors.join(', ')}</p>
                  {book.release_year && (
                    <p className="t-fine-print text-[var(--color-text-secondary)]">{book.release_year}</p>
                  )}
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}

      {showDropdown && !searching && results.length === 0 && query.trim() && (
        <div className="absolute z-50 w-full mt-1 bg-[var(--color-bg-raised)] border border-[var(--color-divider)] rounded-card shadow-lg px-4 py-3">
          <p className="t-body-m text-[var(--color-text-secondary)]">No books found for "{query}"</p>
        </div>
      )}
    </div>
  )
}
