import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { supabase, invokeFunction, KLUVS_CLIENT_HEADERS } from '../supabase'
import { useAuth } from '../contexts/AuthContext'
import Header from '../components/Header'
import Footer from '../components/Footer'
import KluvsSpinner from '../components/KluvsSpinner'
import AvatarStack from '../components/ui/AvatarStack'
import BookCover from '../components/ui/BookCover'
import Button from '../components/ui/Button'
import EmptyState from '../components/ui/EmptyState'
import Icon from '../components/ui/Icon'
import { parseLocalDate, parseScheduledAt } from '../utils/dates'
import type { ClubPreview, JoinPreviewResponse, JoinResponse } from '../types'

// Join screen, web — design-system/docs/screens/join.md (§ Web, § States).

type Status = 'loading' | 'ready' | 'invalid' | 'unreachable'

// Set just before the OAuth redirect so the page joins on its own when the visitor comes back
// signed in. A visitor who was already signed in gets the Join button instead.
const JOIN_AFTER_SIGN_IN_KEY = 'kluvs:joinAfterSignIn'

/** "Today at 7:00 PM · next discussion", or "Thu, Dec 10 at 7:00 PM · next discussion, in 5 days". */
function formatNextDiscussion(iso: string): { when: string; hint: string } {
  const date = parseScheduledAt(iso)
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  const days = Math.round((day.getTime() - today.getTime()) / 86_400_000)

  if (days === 0) return { when: `Today at ${time}`, hint: 'next discussion' }
  if (days === 1) return { when: `Tomorrow at ${time}`, hint: 'next discussion' }
  const dateLabel = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
  return {
    when: `${dateLabel} at ${time}`,
    hint: days > 1 ? `next discussion, in ${days} days` : 'next discussion',
  }
}

export default function JoinPage() {
  const { token } = useParams<{ token: string }>()
  const navigate = useNavigate()
  const { refreshMemberData } = useAuth()
  // refreshMemberData isn't memoized; read it through a ref so it doesn't re-run the load effect
  const refreshMemberDataRef = useRef(refreshMemberData)
  useEffect(() => {
    refreshMemberDataRef.current = refreshMemberData
  })

  const [club, setClub] = useState<ClubPreview | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [signedIn, setSignedIn] = useState(false)
  const [joining, setJoining] = useState(false)
  const [signingIn, setSigningIn] = useState<'discord' | 'google' | null>(null)
  const [joinError, setJoinError] = useState<string | null>(null)

  const join = useCallback(async (preview: ClubPreview) => {
    if (!token) return
    try {
      setJoining(true)
      setJoinError(null)
      const { data, error } = await invokeFunction<JoinResponse>('join', {
        method: 'POST',
        body: { token },
      })
      if (error) throw error
      if (!data) throw new Error("Couldn't join the club. Try again.")
      // The join already succeeded; a failed refresh only leaves the club list stale until the
      // next member lookup, so it shouldn't turn into a join error.
      refreshMemberDataRef.current().catch(() => {})
      navigate(`/clubs/${data.club_id}`, { replace: true })
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : ''
      setJoinError(
        message.includes('Already a member')
          ? `You're already in ${preview.name}.`
          : message || "Couldn't join the club. Try again."
      )
      setJoining(false)
    }
  }, [token, navigate])

  const load = useCallback(async () => {
    if (!token) {
      setStatus('invalid')
      return
    }
    setStatus('loading')
    try {
      // Raw fetch: the preview is public and needs no Supabase session (no Authorization header).
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/join?token=${encodeURIComponent(token)}`,
        {
          headers: {
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
            'Content-Type': 'application/json',
            ...KLUVS_CLIENT_HEADERS,
          },
        }
      )
      if (!res.ok) {
        // 400/404 ("Invalid or expired invite", "Club not found"): the invite doesn't work.
        // Anything else is the server failing, which the visitor can only retry.
        setStatus(res.status === 400 || res.status === 404 ? 'invalid' : 'unreachable')
        return
      }
      const json: JoinPreviewResponse = await res.json()
      if (!json.valid) {
        setStatus('invalid')
        return
      }

      const { data: sessionData } = await supabase.auth.getSession()
      const hasSession = !!sessionData?.session
      setClub(json.club)
      setSignedIn(hasSession)
      setStatus('ready')

      // Back from the OAuth redirect this page started: join straight away.
      if (hasSession && sessionStorage.getItem(JOIN_AFTER_SIGN_IN_KEY) === token) {
        sessionStorage.removeItem(JOIN_AFTER_SIGN_IN_KEY)
        await join(json.club)
      }
    } catch {
      setStatus('unreachable')
    }
  }, [token, join])

  useEffect(() => {
    load()
  }, [load])

  const handleSignIn = async (provider: 'discord' | 'google') => {
    if (!token) return
    setSigningIn(provider)
    sessionStorage.setItem(JOIN_AFTER_SIGN_IN_KEY, token)
    await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/join/${token}` },
    })
  }

  // The way out without joining: browser back may leave Kluvs (opened from a chat) or walk
  // back through the sign-in provider. `/` is Login signed out and Me signed in.
  const notNow = (
    <Button variant="text" className="mt-2 self-center" onClick={() => navigate('/')}>
      Not now
    </Button>
  )

  const renderInvitation = (preview: ClubPreview) => {
    const memberLabel = preview.member_count === 1 ? '1 member' : `${preview.member_count} members`
    const since = preview.founded_date ? ` · since ${parseLocalDate(preview.founded_date).getFullYear()}` : ''
    const book = preview.current_book
    const next = book && preview.next_discussion_at ? formatNextDiscussion(preview.next_discussion_at) : null

    return (
      // Below 600 wide the card drops its border and background (screen.join.web-card)
      <div className="w-full px-6 text-center min-[600px]:w-[520px] min-[600px]:p-10 min-[600px]:rounded-2xl min-[600px]:bg-[var(--color-bg-raised)] min-[600px]:border min-[600px]:border-[var(--color-divider)]">
        <p className="t-eyebrow text-[var(--color-text-meta)]">You're invited to</p>
        <h1 className="t-headline-l text-[var(--color-text-primary)] mt-2">{preview.name}</h1>

        <AvatarStack
          fill
          members={preview.members_preview.map(m => ({ name: m.initials }))}
          total={preview.member_count}
          className="mt-6"
        />
        <p className="t-caption mt-3">{memberLabel}{since}</p>

        <div className="mt-8 pt-6 border-t border-[var(--color-divider)]">
          {book ? (
            <div className="flex gap-4 items-start text-left">
              <BookCover imageUrl={book.image_url} title={book.title} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="t-eyebrow text-[var(--color-text-meta)]">Now reading</p>
                <p className="t-title-m t-feature text-[var(--color-text-primary)] mt-1">{book.title}</p>
                {book.author.trim() && <p className="t-caption">{book.author}</p>}
                {next && (
                  <p className="mt-3 flex gap-2 items-center text-[var(--color-text-meta)]">
                    <Icon name="ic_schedule" size={16} />
                    <span>
                      <span className="t-label text-[var(--color-text-primary)]">{next.when}</span>
                      <span className="t-caption"> · {next.hint}</span>
                    </span>
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div>
              <p className="t-title-m t-feature text-[var(--color-text-primary)]">Between books</p>
              <p className="t-caption">They're picking what to read next.</p>
            </div>
          )}
        </div>

        {signedIn ? (
          <div className="mt-6 flex flex-col">
            {/* Focused when the preview loads, so Enter joins */}
            <Button variant="primary" autoFocus disabled={joining} onClick={() => join(preview)}>
              {joining && <KluvsSpinner size={14} color="var(--color-on-primary)" />}
              {joining ? 'Joining…' : 'Join'}
            </Button>
            {notNow}
          </div>
        ) : (
          <>
            <div className="mt-6 flex flex-col gap-3">
              <Button
                variant="social"
                onClick={() => handleSignIn('discord')}
                disabled={signingIn !== null}
                className="bg-discord hover:bg-discord-hover disabled:opacity-60 text-white"
              >
                {signingIn === 'discord'
                  ? <KluvsSpinner size={16} color="currentColor" />
                  : <Icon name="brand_discord" />}
                Continue with Discord
              </Button>
              <Button
                variant="social"
                onClick={() => handleSignIn('google')}
                disabled={signingIn !== null}
                className="bg-google-bg hover:bg-google-bg-hover border border-google-stroke disabled:opacity-60 text-google-text"
              >
                {signingIn === 'google'
                  ? <KluvsSpinner size={16} color="currentColor" />
                  : <Icon name="brand_google" />}
                Continue with Google
              </Button>
            </div>
            <p className="t-fine-print mt-4">Sign in and you'll join {preview.name} right away.</p>
            {notNow}
          </>
        )}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex flex-col">
      <Header showOpenAppButton={signedIn} />

      {/* Join failures keep the page and say why (same toast as ClubLayout's action errors) */}
      {joinError && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md flex items-start gap-3 bg-[var(--color-bg-elevated)] border border-danger/40 rounded-card p-4 shadow-lg"
        >
          <p className="t-label flex-1 text-danger">{joinError}</p>
          <button
            onClick={() => setJoinError(null)}
            aria-label="Dismiss error"
            className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            <Icon name="ic_close" size={16} />
          </button>
        </div>
      )}

      <main className="flex-1 flex items-center justify-center py-16">
        {status === 'loading' ? (
          <KluvsSpinner size={48} />
        ) : status === 'invalid' ? (
          <EmptyState
            heading="This invite doesn't open."
            body="It may have expired or been used up. Ask the club for a fresh link."
            illustration="invite-invalid"
            action={<Button variant="secondary" onClick={() => navigate('/')}>Go to Kluvs</Button>}
            className="px-6"
          />
        ) : status === 'unreachable' ? (
          <EmptyState
            heading="Can't reach the club."
            body="Check your connection and try again."
            illustration="connection-error"
            inline
            action={<Button variant="secondary" onClick={load}>Retry</Button>}
            className="px-6"
          />
        ) : club ? (
          renderInvitation(club)
        ) : null}
      </main>

      <Footer showVersion />
    </div>
  )
}
