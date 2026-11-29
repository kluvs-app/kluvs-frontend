import { useState, useEffect, useCallback, type ReactNode } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { invokeFunction, FunctionError } from '../supabase'
import type { DiscussionAttendanceRecord, DiscussionDetail, RsvpStatus } from '../types'
import { useAuth } from '../contexts/AuthContext'
import { useMobileTopBar } from '../contexts/MobileTopBarContext'
import { useClubOutlet } from '../contexts/ClubOutletContext'
import { isPast, parseScheduledAt } from '../utils/dates'
import { toAttendancePeople } from '../utils/attendance'
import KluvsSpinner from '../components/KluvsSpinner'
import KebabMenu from '../components/ui/KebabMenu'
import ErrorState from '../components/ui/ErrorState'
import AttendanceCard from '../components/AttendanceCard'
import AttendanceColumn from '../components/AttendanceColumn'
import DiscussionNotesField from '../components/DiscussionNotesField'
import AttendanceRosterModal from '../components/modals/AttendanceRosterModal'
import DiscussionModal from '../components/modals/DiscussionModal'
import DeleteDiscussionModal from '../components/modals/DeleteDiscussionModal'

function MetaRow({ icon, children }: { icon: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 min-w-0">
      {/* screen.discussion.meta-icon */}
      <span className="material-symbols-outlined text-[var(--color-text-meta)] shrink-0" style={{ fontSize: 18 }} aria-hidden="true">
        {icon}
      </span>
      {children}
    </li>
  )
}

function formatWhen(scheduledAt: string): string {
  const date = parseScheduledAt(scheduledAt)
  const day = date.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }),
  })
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  return `${day} · ${time}`
}

export default function DiscussionPage() {
  const { slug, discussionId } = useParams<{ slug: string; discussionId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const { member, isOnline } = useAuth()
  const { setTopBar, resetTopBar } = useMobileTopBar()
  const { club, refreshClub, setError } = useClubOutlet()

  const [discussion, setDiscussion] = useState<DiscussionDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [showRosterModal, setShowRosterModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)

  const loadPage = useCallback(async () => {
    if (!slug || !discussionId) return
    try {
      setLoading(true)
      setLoadError(null)
      const { data: detail, error: err } = await invokeFunction<DiscussionDetail>(
        `discussion?id=${encodeURIComponent(discussionId)}`,
        { method: 'GET' }
      )
      if (err) throw err
      if (!detail) throw new Error('Failed to load discussion')

      // The discussion belongs to another club: move to its real address.
      if (detail.club_id !== slug) {
        navigate(`/clubs/${detail.club_id}/discussions/${discussionId}`, { replace: true })
        return
      }

      setDiscussion(detail)
    } catch (err: unknown) {
      if (err instanceof FunctionError && err.status === 404) {
        navigate(`/clubs/${slug}`, { replace: true })
        return
      }
      setLoadError(err instanceof Error ? err.message : 'Failed to load discussion')
    } finally {
      setLoading(false)
    }
  }, [slug, discussionId, navigate])

  useEffect(() => {
    loadPage()
  }, [loadPage])

  // After an edit: refresh the details in place, without the full-screen spinner.
  const refreshDiscussion = async () => {
    if (!discussionId) return
    try {
      const { data, error: err } = await invokeFunction<DiscussionDetail>(
        `discussion?id=${encodeURIComponent(discussionId)}`,
        { method: 'GET' }
      )
      if (err) throw err
      setDiscussion(data)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to refresh discussion')
    }
  }

  // Back returns to wherever the user came from; with no in-app history (a shared link,
  // a reload) it goes to the club.
  const hasHistory = location.key !== 'default'
  const goBack = useCallback(() => {
    if (hasHistory) navigate(-1)
    else navigate(`/clubs/${slug}`)
  }, [hasHistory, navigate, slug])

  // Mobile top bar
  const title = discussion?.title
  const clubName = club.name
  useEffect(() => {
    if (!title) return
    setTopBar({ title, backLabel: hasHistory ? 'Back' : clubName, onBack: goBack })
    return resetTopBar
  }, [title, clubName, hasHistory, goBack, setTopBar, resetTopBar])

  // RSVP: patch the attendance in place; roll back if the save fails.
  const handleRsvpChange = async (status: RsvpStatus | null) => {
    if (!discussion || !member) return
    const previous = discussion.attendance
    const hasAnswered = previous.responses.some(r => r.member_id === member.id)
    const responses = status === null
      ? previous.responses.filter(r => r.member_id !== member.id)
      : hasAnswered
        ? previous.responses.map(r => (r.member_id === member.id ? { ...r, status } : r))
        : [...previous.responses, { member_id: member.id, name: member.name, status }]

    setDiscussion(d => d && { ...d, attendance: { ...d.attendance, my_status: status, responses } })

    try {
      setError(null)
      const { error: err } = status === null
        ? await invokeFunction<null>(
            `discussion-attendance?discussion_id=${encodeURIComponent(discussion.id)}`,
            { method: 'DELETE' }
          )
        : await invokeFunction<DiscussionAttendanceRecord>('discussion-attendance', {
            method: 'POST',
            body: { discussion_id: discussion.id, status },
          })
      if (err) throw err
    } catch (err: unknown) {
      setDiscussion(d => d && { ...d, attendance: previous })
      setError(err instanceof Error ? err.message : 'Failed to save your answer')
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="text-center">
          <KluvsSpinner size={64} className="mx-auto" />
          <p className="t-body-l mt-6 text-[var(--color-text-primary)]">
            Loading discussion…
          </p>
        </div>
      </div>
    )
  }

  if (!discussion) {
    return loadError ? (
      <main className="px-6">
        <ErrorState message={loadError} isNoConnection={!isOnline} onRetry={loadPage} />
      </main>
    ) : null
  }

  const past = isPast(discussion.scheduled_at)
  const isAdmin = discussion.my_role === 'owner' || discussion.my_role === 'admin'
  const currentMemberId = member?.id ?? null
  const people = toAttendancePeople(discussion.attendance, club.members, currentMemberId)

  return (
    <>
      <div className="px-5 py-5 lg:px-14 lg:pt-10 lg:pb-16 max-w-[1300px] mx-auto">
        {/* Header (masthead at lg+) */}
        <header className="pb-5 lg:pb-8 lg:mb-10 lg:border-b lg:border-[var(--color-divider)]">
          <div className="flex items-center gap-2 mb-2 lg:h-12 lg:-ml-3 lg:mb-3">
            {/* lg+: the detail top bar's back arrow; below lg the mobile top bar has it */}
            <button
              onClick={goBack}
              aria-label="Back"
              className="hidden lg:flex items-center justify-center w-10 h-10 rounded-md transition-colors duration-[120ms] hover:bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)]"
            >
              <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">arrow_back</span>
            </button>
            <span className="t-eyebrow flex-1 text-[var(--color-text-secondary)]">
              {past ? 'Past Discussion' : 'Discussion'}
            </span>
            {isAdmin && (
              <KebabMenu
                items={[
                  { label: 'Edit', onClick: () => setShowEditModal(true) },
                  { label: 'Delete', danger: true, onClick: () => setShowDeleteModal(true) },
                ]}
              />
            )}
          </div>
          <h1 className="t-headline-s lg:t-headline-l text-[var(--color-text-primary)] mb-3 lg:mb-4">
            {discussion.title}
          </h1>
          <ul className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-6">
            <MetaRow icon={past ? 'check' : 'schedule'}>
              <span className="t-body-m text-[var(--color-text-primary)]">
                {past ? `Held on ${formatWhen(discussion.scheduled_at)}` : formatWhen(discussion.scheduled_at)}
              </span>
            </MetaRow>
            {discussion.location && (
              <MetaRow icon="location_on">
                <span className="t-body-m text-[var(--color-text-primary)] truncate">{discussion.location}</span>
              </MetaRow>
            )}
            <MetaRow icon="book">
              <span className="t-title-s t-feature text-[var(--color-text-primary)] truncate">{discussion.book.title}</span>
            </MetaRow>
          </ul>
        </header>

        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[1.4fr_1fr] lg:gap-14 lg:items-start">
          {/* Below lg: the attendance card sits between the header and My Notes */}
          <div className="lg:hidden">
            <AttendanceCard
              roster={discussion.attendance}
              people={people}
              currentMemberId={currentMemberId}
              isPast={past}
              onChange={handleRsvpChange}
              onOpenRoster={() => setShowRosterModal(true)}
            />
          </div>

          {/* Phase 1: a tab-strip-height row stands in for Board / My Notes tabs */}
          <section aria-labelledby="discussion-my-notes">
            <div className="h-12 flex items-center border-b border-[var(--color-divider)]">
              <h2 id="discussion-my-notes" className="t-eyebrow text-[var(--color-text-secondary)]">
                My Notes
              </h2>
            </div>
            <div className="mt-4 space-y-3">
              <p className="t-caption flex items-center gap-1.5">
                {/* screen.discussion.lock-icon */}
                <span className="material-symbols-outlined" style={{ fontSize: 14 }} aria-hidden="true">lock</span>
                Only you can see your notes.
              </p>
              <DiscussionNotesField
                key={discussion.id}
                discussionId={discussion.id}
                initialNote={discussion.my_note}
              />
            </div>
          </section>

          {/* lg+: the attendance column, sticky while the pane scrolls */}
          <aside className="hidden lg:block lg:sticky lg:top-10">
            <AttendanceColumn
              roster={discussion.attendance}
              people={people}
              isPast={past}
              onChange={handleRsvpChange}
              onOpenRoster={() => setShowRosterModal(true)}
            />
          </aside>
        </div>
      </div>

      <AttendanceRosterModal
        isOpen={showRosterModal}
        onClose={() => setShowRosterModal(false)}
        people={people}
      />
      {isAdmin && (
        <>
          <DiscussionModal
            isOpen={showEditModal}
            onClose={() => setShowEditModal(false)}
            selectedClub={club}
            editingDiscussion={discussion}
            onDiscussionSaved={() => {
              refreshDiscussion()
              // The club's timeline shows this discussion too
              refreshClub()
            }}
            onError={setError}
          />
          <DeleteDiscussionModal
            isOpen={showDeleteModal}
            onClose={() => setShowDeleteModal(false)}
            discussionToDelete={discussion}
            selectedClub={club}
            onDiscussionDeleted={() => {
              navigate(`/clubs/${club.id}`, { replace: true })
              refreshClub()
            }}
            onError={setError}
          />
        </>
      )}
    </>
  )
}
