import { useState, useEffect, useCallback } from 'react'
import { Outlet, useParams, useNavigate } from 'react-router-dom'
import { invokeFunction } from '../supabase'
import type { Club } from '../types'
import { useAuth } from '../contexts/AuthContext'
import type { ClubOutletContext } from '../contexts/ClubOutletContext'
import KluvsSpinner from '../components/KluvsSpinner'
import ErrorState from '../components/ui/ErrorState'
import ClubListPane from '../components/layout/ClubListPane'
import Icon from '../components/ui/Icon'

/**
 * The shell for `/clubs/:slug` and its children. It loads the club once and keeps the lg+ club
 * list mounted, so moving between the club page and a Discussion only swaps the content pane.
 */
export default function ClubLayout() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { member, isOnline } = useAuth()

  const memberClub = member?.clubs.find((c) => c.id === slug)
  const serverId = memberClub?.server_id ?? ''

  const [club, setClub] = useState<Club | null>(null)
  const [loading, setLoading] = useState(true)
  const [clubLoading, setClubLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Persist last-visited club slug
  useEffect(() => {
    if (slug) localStorage.setItem('kluvs:lastClub', slug)
  }, [slug])

  // Redirect if this club isn't in the member's list
  useEffect(() => {
    if (member && !memberClub) navigate('/clubs', { replace: true })
  }, [member, memberClub, navigate])

  // Warm up edge functions
  useEffect(() => {
    // Fire-and-forget cold-start pings: the response (a 400 for missing params) is never read.
    invokeFunction<unknown>('session', { method: 'GET' }).catch(() => {})
    invokeFunction<unknown>('book-search', { method: 'GET' }).catch(() => {})
  }, [])

  const fetchClub = useCallback(async (clubId: string) => {
    try {
      setLoading(true)
      setError(null)
      const { data, error: err } = await invokeFunction<Club>(
        `club?id=${encodeURIComponent(clubId)}`,
        { method: 'GET' }
      )
      if (err) throw err
      setClub(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch club details')
    } finally {
      setLoading(false)
    }
  }, [])

  // Fetch club details whenever slug changes
  useEffect(() => {
    if (!slug) return
    fetchClub(slug)
  }, [slug, serverId, fetchClub])

  const refreshClub = useCallback(async () => {
    if (!slug) return
    try {
      setClubLoading(true)
      const { data, error: err } = await invokeFunction<Club>(
        `club?id=${encodeURIComponent(slug)}`,
        { method: 'GET' }
      )
      if (err) throw err
      setClub(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to refresh club details')
    } finally {
      setClubLoading(false)
    }
  }, [slug])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="text-center">
          <KluvsSpinner size={64} className="mx-auto" />
          <p className="t-body-l mt-6 text-[var(--color-text-primary)]">
            Loading club…
          </p>
        </div>
      </div>
    )
  }

  if (!club) {
    return error ? (
      <main className="px-6">
        <ErrorState
          message={error}
          isNoConnection={!isOnline}
          onRetry={slug ? () => fetchClub(slug) : undefined}
        />
      </main>
    ) : null
  }

  const context: ClubOutletContext = { club, setClub, refreshClub, clubLoading, setError }

  return (
    <>
      {/* Action errors (e.g. a failed member removal). Sits above modals (z-50) so it is
          visible while the modal that triggered it is still open. */}
      {error && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md flex items-start gap-3 bg-[var(--color-bg-elevated)] border border-danger/40 rounded-card p-4 shadow-lg"
        >
          <p className="t-label flex-1 text-danger">{error}</p>
          <button
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            <Icon name="ic_close" size={16} />
          </button>
        </div>
      )}

      {/* lg+: the club list beside the content pane; below lg only the pane shows */}
      <div className="bg-[var(--color-bg)] lg:grid lg:grid-cols-[minmax(280px,22%)_1fr] lg:h-screen lg:overflow-hidden">
        <ClubListPane activeClub={club} onError={setError} />
        <div className="lg:overflow-y-auto">
          <Outlet context={context} />
        </div>
      </div>
    </>
  )
}
