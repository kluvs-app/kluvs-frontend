import { getAvatarUrl } from '../supabase'
import type { Club, ClubMember } from '../types'
import Avatar from './ui/Avatar'
import Button from './ui/Button'
import Icon from './ui/Icon'

interface MembersTableProps {
  selectedClub: Club
  isAdmin: boolean
  currentMemberId?: number
  onAddMember: () => void
  onEditMember: (member: ClubMember) => void
  onDeleteMember: (member: ClubMember) => void
}

export default function MembersTable({
  selectedClub,
  isAdmin,
  currentMemberId,
  onAddMember,
  onEditMember,
  onDeleteMember
}: MembersTableProps) {
  return (
    <>
      {/* Section heading */}
      <div className="flex justify-between items-center mb-4">
        <p className="t-eyebrow text-[var(--color-text-secondary)]">
          Members ({selectedClub.members.length})
        </p>
        {isAdmin && (
          <Button
            variant="primary"
            onClick={onAddMember}
          >
            Add Member
          </Button>
        )}
      </div>

      {/* Flat list */}
      <div>
        {selectedClub.members.map(member => (
          <div
            key={member.id}
            className="flex items-center gap-4 py-3.5 border-b border-[var(--color-divider)] last:border-b-0 group"
          >
            {/* Avatar */}
            <Avatar
              name={member.name}
              userId={String(member.id)}
              imageUrl={member.avatar_path ? getAvatarUrl(member.avatar_path) : null}
              size="lg"
              isOwn={member.id === currentMemberId}
            />

            {/* Name + handle */}
            <div className="flex-1 min-w-0">
              <p className="t-label text-[var(--color-text-primary)]">
                {member.name}
              </p>
              <p className="t-fine-print text-[var(--color-text-secondary)] mt-0.5">
                @{member.handle}
              </p>
            </div>

            {/* Right side: pts + admin actions */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <span className="t-label flex items-center gap-1.5 text-[var(--color-text-secondary)] tabular-nums">
                {member.books_read}
                <Icon name="ic_book" size={16} />
              </span>

              {isAdmin && (
                <div className="flex items-center gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => { e.stopPropagation(); onEditMember(member) }}
                    className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] p-1.5 rounded transition-colors"
                    aria-label={`Edit ${member.name}`}
                  >
                    <Icon name="ic_edit" size={14} />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDeleteMember(member) }}
                    className="text-danger hover:text-danger-hover p-1.5 rounded transition-colors"
                    aria-label={`Delete ${member.name}`}
                  >
                    <Icon name="ic_delete" size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </>
  )
}
