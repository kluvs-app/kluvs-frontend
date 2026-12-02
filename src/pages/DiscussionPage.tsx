import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { invokeFunction, FunctionError } from '../supabase'
import type {
  BoardFeedResponse,
  BoardPost,
  DiscussionAttendanceRecord,
  DiscussionDetail,
  DiscussionReadyRequest,
  RsvpStatus,
} from '../types'
import { useAuth } from '../contexts/AuthContext'
import { useMobileTopBar } from '../contexts/MobileTopBarContext'
import { useClubOutlet } from '../contexts/ClubOutletContext'
import { isPast, parseScheduledAt } from '../utils/dates'
import { toAttendancePeople } from '../utils/attendance'
import { appendBoardPage, BOARD_PAGE_SIZE, knownBoardEntries, prependBoardEntry } from '../utils/board'
import KluvsSpinner from '../components/KluvsSpinner'
import KebabMenu from '../components/ui/KebabMenu'
import ErrorState from '../components/ui/ErrorState'
import TabStrip from '../components/ui/TabStrip'
import AttendanceCard from '../components/AttendanceCard'
import AttendanceColumn from '../components/AttendanceColumn'
import DiscussionNotesField from '../components/DiscussionNotesField'
import DiscussionBoard from '../components/DiscussionBoard'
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

type DiscussionTab = 'board' | 'notes'

const TABS: Array<{ id: DiscussionTab; label: string }> = [
  { id: 'board', label: 'Board' },
  { id: 'notes', label: 'My Notes' },
]

const boardQuery = (discussionId: string, cursor?: string) => {
  const params = new URLSearchParams({ discussion_id: discussionId, limit: String(BOARD_PAGE_SIZE) })
  if (cursor) params.set('cursor', cursor)
  return `board-post?${params}`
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

  const [activeTab, setActiveTab] = useState<DiscussionTab>('board')

  // The Board loads alongside the discussion; only the Board waits for it.
  const [boardPosts, setBoardPosts] = useState<BoardPost[]>([])
  const [boardCursor, setBoardCursor] = useState<string | null>(null)
  const [myReady, setMyReady] = useState(false)
  const [boardLoading, setBoardLoading] = useState(true)
  const [boardError, setBoardError] = useState<string | null>(null)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(false)
  const [readyBusy, setReadyBusy] = useState(false)
  const loadingMoreRef = useRef(false)
  // Drops Board responses for a discussion the user has already left.
  const boardDiscussionRef = useRef(discussionId)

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

  // First page of the Board (newest first), unknown entry kinds dropped.
  const loadBoard = useCallback(async () => {
    if (!discussionId) return
    boardDiscussionRef.current = discussionId
    try {
      setBoardLoading(true)
      setBoardError(null)
      setLoadMoreError(false)
      const { data, error: err } = await invokeFunction<BoardFeedResponse>(boardQuery(discussionId), { method: 'GET' })
      if (err) throw err
      if (!data) throw new Error('Failed to load the Board')
      if (boardDiscussionRef.current !== discussionId) return
      setBoardPosts(knownBoardEntries(data.posts))
      setBoardCursor(data.next_cursor)
      setMyReady(data.my_ready)
    } catch (err: unknown) {
      if (boardDiscussionRef.current !== discussionId) return
      setBoardError(err instanceof Error ? err.message : 'Failed to load the Board')
    } finally {
      if (boardDiscussionRef.current === discussionId) setBoardLoading(false)
    }
  }, [discussionId])

  useEffect(() => {
    loadBoard()
  }, [loadBoard])

  // Next page, when the end of the feed scrolls into view. One request at a time; entries
  // already in the feed are skipped.
  const loadMoreBoard = useCallback(async () => {
    if (!discussionId || !boardCursor || loadingMoreRef.current) return
    loadingMoreRef.current = true
    try {
      setLoadingMore(true)
      setLoadMoreError(false)
      const { data, error: err } = await invokeFunction<BoardFeedResponse>(
        boardQuery(discussionId, boardCursor),
        { method: 'GET' }
      )
      if (err) throw err
      if (!data) throw new Error('Failed to load more posts')
      if (boardDiscussionRef.current !== discussionId) return
      setBoardPosts(posts => appendBoardPage(posts, knownBoardEntries(data.posts)))
      setBoardCursor(data.next_cursor)
    } catch {
      // Shown inline at the end of the feed, with a Retry.
      setLoadMoreError(true)
    } finally {
      loadingMoreRef.current = false
      setLoadingMore(false)
    }
  }, [discussionId, boardCursor])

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

  // Ready toggle. A 409 means the discussion has just started: reload it so the Ready row
  // goes away, and leave the Board as it was.
  const handleReadyChange = async (ready: boolean) => {
    if (!discussion || !member) return
    try {
      setReadyBusy(true)
      setError(null)
      if (ready) {
        const { data, error: err } = await invokeFunction<BoardPost>('discussion-ready', {
          method: 'POST',
          body: { discussion_id: discussion.id } satisfies DiscussionReadyRequest,
        })
        if (err) throw err
        if (!data) throw new Error('Failed to mark you ready')
        setBoardPosts(posts => prependBoardEntry(posts, data))
      } else {
        const { error: err } = await invokeFunction<null>(
          `discussion-ready?discussion_id=${encodeURIComponent(discussion.id)}`,
          { method: 'DELETE' }
        )
        if (err) throw err
        setBoardPosts(posts => posts.filter(p => !(p.kind === 'ready' && p.author.member_id === member.id)))
      }
      setMyReady(ready)
    } catch (err: unknown) {
      if (err instanceof FunctionError && err.status === 409) {
        refreshDiscussion()
        return
      }
      setError(err instanceof Error ? err.message : 'Failed to update Ready')
    } finally {
      setReadyBusy(false)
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

          {/* Board / My Notes. Both panels stay mounted so a draft or note survives a tab switch. */}
          <section className="min-w-0">
            <TabStrip
              tabs={TABS}
              activeId={activeTab}
              onChange={id => setActiveTab(id as DiscussionTab)}
              idPrefix="discussion"
              label="Discussion"
            />
            <div
              role="tabpanel"
              id="discussion-panel-board"
              aria-labelledby="discussion-tab-board"
              hidden={activeTab !== 'board'}
              className="mt-4"
            >
              <DiscussionBoard
                key={discussion.id}
                discussionId={discussion.id}
                currentMember={member}
                posts={boardPosts}
                loading={boardLoading}
                error={boardError}
                isNoConnection={!isOnline}
                onRetry={loadBoard}
                hasMore={boardCursor !== null}
                loadingMore={loadingMore}
                loadMoreError={loadMoreError}
                onLoadMore={loadMoreBoard}
                myReady={myReady}
                readyBusy={readyBusy}
                onReadyChange={handleReadyChange}
                isPast={past}
                canModerate={isAdmin}
                onPostCreated={post => setBoardPosts(posts => prependBoardEntry(posts, post))}
                onPostSaved={post => setBoardPosts(posts => posts.map(p => (p.id === post.id ? post : p)))}
                onPostDeleted={id => setBoardPosts(posts => posts.filter(p => p.id !== id))}
                onError={message => setError(message || null)}
              />
            </div>
            <div
              role="tabpanel"
              id="discussion-panel-notes"
              aria-labelledby="discussion-tab-notes"
              hidden={activeTab !== 'notes'}
              className="mt-4 space-y-3"
            >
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
