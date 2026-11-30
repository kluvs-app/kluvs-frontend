import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { invokeFunction } from '../../supabase'
import type { Club } from '../../types'
import { useAuth } from '../../contexts/AuthContext'
import { isPast, parseScheduledAt } from '../../utils/dates'
import RoleEyebrow from '../ui/RoleEyebrow'
import AddClubModal from '../modals/AddClubModal'

interface ClubListPaneProps {
  /** The club shown in the content pane; its row is selected. ClubLayout loads it, so the pane doesn't. */
  activeClub: Club
  onError: (message: string) => void
}

/** The web (lg+) list of the member's clubs beside a club's content pane. */
export default function ClubListPane({ activeClub, onError }: ClubListPaneProps) {
  const navigate = useNavigate()
  const { member, refreshMemberData } = useAuth()
  const [paneClubs, setPaneClubs] = useState<Record<string, Club>>({})
  const [showAddClubModal, setShowAddClubModal] = useState(false)

  // Club IDs already fetched (or provided by the page), to avoid duplicate requests
  const fetchedRef = useRef(new Set<string>())

  // Keep the active club's row in sync with the page's copy
  useEffect(() => {
    fetchedRef.current.add(activeClub.id)
    setPaneClubs(prev => ({ ...prev, [activeClub.id]: activeClub }))
  }, [activeClub])

  // Pre-fetch the other clubs so every row shows its book, members and next date
  useEffect(() => {
    for (const c of member?.clubs ?? []) {
      if (fetchedRef.current.has(c.id)) continue
      fetchedRef.current.add(c.id)
      invokeFunction<Club>(`club?id=${encodeURIComponent(c.id)}`, { method: 'GET' })
        .then(({ data }) => {
          if (data) setPaneClubs(prev => ({ ...prev, [c.id]: data }))
        })
        // Prefetch only: a row without data shows a dash, and opening the club loads it properly.
        .catch(() => {})
    }
  }, [member?.clubs])

  const clubs = member?.clubs ?? []

  return (
    <div className="hidden lg:block border-r border-[var(--color-divider)] overflow-y-auto bg-[var(--color-bg)]">
      {/* Pane header */}
      <div className="border-b border-[var(--color-divider)] px-6 py-[18px]">
        <div className="flex items-center justify-between gap-3">
          <span className="t-eyebrow text-[var(--color-text-secondary)]">
            YOUR CLUBS
          </span>
          <button
            onClick={() => setShowAddClubModal(true)}
            className="inline-flex items-center justify-center w-6 h-6 rounded-md transition-colors duration-[120ms] hover:bg-[var(--color-bg-elevated)] text-[var(--color-text-secondary)]"
            title="Add club"
            aria-label="Add club"
          >
            <span className="material-symbols-outlined" style={{ fontSize: 20 }} aria-hidden="true">add</span>
          </button>
        </div>
      </div>

      {/* Club rows */}
      <div className="divide-y divide-[var(--color-divider)]">
        {clubs.map((c) => {
          const isActive = c.id === activeClub.id
          const paneClub = paneClubs[c.id]
          return (
            <button
              key={c.id}
              onClick={() => {
                navigate(`/clubs/${c.id}`, { replace: true })
              }}
              aria-current={isActive ? 'page' : undefined}
              className={[
                'w-full text-left px-6 py-3.5 border-l-[3px] transition-colors duration-[120ms] relative',
                isActive
                  ? 'border-l-primary bg-[rgba(209,109,48,0.06)]'
                  : 'border-l-transparent hover:bg-[var(--color-bg-elevated)]',
              ].join(' ')}
            >
              {/* Club name + role */}
              <div className="flex items-center justify-between gap-2 mb-2">
                <p className="t-title-m text-[var(--color-text-primary)] truncate">
                  {c.name}
                </p>
                <RoleEyebrow role={c.role} />
              </div>

              {/* Book reading */}
              {paneClub?.active_session?.book.title && (
                <p className="t-title-s t-feature text-[var(--color-text-secondary)] truncate mb-2">
                  {paneClub.active_session.book.title}
                </p>
              )}

              {/* Members + next date */}
              {paneClub?.members ? (
                <div className="t-eyebrow flex items-center justify-between text-[var(--color-text-secondary)]">
                  <div>{paneClub.members.length} MEMBERS</div>
                  {(() => {
                    const next = paneClub.active_session?.discussions.find((d) => !isPast(d.scheduled_at))
                    if (!next?.scheduled_at) return null
                    const parsedDate = parseScheduledAt(next.scheduled_at)
                    if (isNaN(parsedDate.getTime())) return null
                    return (
                      <div>
                        NEXT · {parsedDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </div>
                    )
                  })()}
                </div>
              ) : (
                <div className="t-fine-print text-[var(--color-text-secondary)]">—</div>
              )}
            </button>
          )
        })}
      </div>

      <AddClubModal
        isOpen={showAddClubModal}
        onClose={() => setShowAddClubModal(false)}
        onClubCreated={() => {
          setShowAddClubModal(false)
          refreshMemberData()
        }}
        onError={onError}
      />
    </div>
  )
}
