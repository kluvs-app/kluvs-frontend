import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'
import { useMobileTopBar } from '../../contexts/MobileTopBarContext'
import { getAvatarUrl } from '../../supabase'
import { getMarketingHref } from '../../utils/domainNav'
import SignOutModal from '../modals/SignOutModal'
import EditProfileModal from '../modals/EditProfileModal'
import DiscordLinkModal from '../modals/DiscordLinkModal'
import Icon from '../ui/Icon'

function nameInitials(name: string): string {
  const parts = name.trim().split(/\s+/)
  return parts.length >= 2
    ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
    : name.slice(0, 2).toUpperCase()
}

export default function MobileTopBar() {
  const { member, refreshMemberData } = useAuth()
  const { theme, setTheme } = useTheme()
  const { state } = useMobileTopBar()

  const [menuOpen, setMenuOpen]               = useState(false)
  const [showSignOut, setShowSignOut]         = useState(false)
  const [showEditProfile, setShowEditProfile] = useState(false)
  const [showDiscordLink, setShowDiscordLink] = useState(false)

  const themeLabel = theme === 'dark' ? 'Dark' : 'Light'
  const cycleTheme = () => setTheme(theme === 'dark' ? 'light' : 'dark')

  const initials  = nameInitials(member?.name ?? '?')
  const avatarUrl = member?.avatar_path ? getAvatarUrl(member.avatar_path) : null
  const isDetail  = !!state.title

  const menuItemBase = 't-label flex items-center gap-3 w-full px-4 py-2.5 text-left transition-colors duration-[120ms]'

  const BackButton = () => {
    const inner = (
      <>
        <Icon name="ic_back" size={18} />
        <span className="t-label text-inherit">
          {state.backLabel ?? 'Back'}
        </span>
      </>
    )

    const cls = 'flex items-center gap-0.5 text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors'

    if (state.onBack) {
      return <button onClick={state.onBack} className={cls}>{inner}</button>
    }
    return (
      <Link to={state.backPath ?? '/'} className={cls}>
        {inner}
      </Link>
    )
  }

  return (
    <>
      <header
        className="lg:hidden fixed top-0 left-0 right-0 z-40 h-14"
        style={{
          background: 'var(--color-bg-raised)',
          borderBottom: '1px solid var(--color-divider)',
        }}
      >
        <div className="h-full px-4 grid grid-cols-[1fr_auto_1fr] items-center">
          {/* Left: back button in detail mode, empty otherwise */}
          <div className="flex items-center">
            {isDetail && <BackButton />}
          </div>

          {/* Center: wordmark — always */}
          <a
            href={getMarketingHref()}
            className="flex items-center justify-center hover:opacity-80 transition-opacity"
            aria-label="Kluvs home"
          >
            <img src="/kluvs-lockup-dark.svg" alt="Kluvs" className="h-6 w-auto dark:hidden" />
            <img src="/kluvs-lockup-light.svg" alt="Kluvs" className="h-6 w-auto hidden dark:block" />
          </a>

          {/* Right: avatar + kebab */}
          <div className="flex items-center justify-end">
          <div className="relative shrink-0">
            <button
              onClick={() => setMenuOpen(v => !v)}
              aria-label="Open user menu"
              aria-expanded={menuOpen}
              aria-haspopup="true"
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl transition-colors hover:bg-[var(--color-bg-elevated)]"
            >
              {/* Avatar */}
              <div className="relative w-8 h-8 shrink-0">
                <div
                  className="t-title-s w-8 h-8 rounded-full flex items-center justify-center text-white"
                  style={{ background: 'var(--color-primary)' }}
                >
                  {initials}
                </div>
                {avatarUrl && (
                  <img
                    src={avatarUrl}
                    alt={member?.name}
                    className="absolute inset-0 w-8 h-8 rounded-full object-cover"
                    onError={e => { e.currentTarget.style.display = 'none' }}
                  />
                )}
              </div>

              <Icon name="ic_more" size={16} className="text-[var(--color-text-secondary)]" />
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} aria-hidden="true" />
                <div
                  className="absolute right-0 top-full mt-2 z-50 w-56 rounded-xl shadow-lg overflow-hidden"
                  style={{
                    background: 'var(--color-bg-raised)',
                    border: '1px solid var(--color-divider)',
                    maxWidth: 'calc(100vw - 1rem)',
                  }}
                  role="menu"
                >
                  {/* Identity header */}
                  <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--color-divider)' }}>
                    <p className="t-label text-[var(--color-text-primary)] truncate">
                      {member?.name ?? 'User'}
                    </p>
                    {member?.handle && (
                      <p className="t-fine-print text-[var(--color-text-secondary)] truncate mt-0.5">
                        {member.handle.startsWith('@') ? member.handle : `@${member.handle}`}
                      </p>
                    )}
                  </div>

                  {/* Edit Profile */}
                  <button
                    role="menuitem"
                    onClick={() => { setShowEditProfile(true); setMenuOpen(false) }}
                    className={`${menuItemBase} text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)]`}
                  >
                    <Icon name="ic_edit" size={18} />
                    Edit Profile
                  </button>

                  {!member?.discord_id && (
                    <button
                      role="menuitem"
                      onClick={() => { setShowDiscordLink(true); setMenuOpen(false) }}
                      className={`${menuItemBase} text-discord hover:bg-[var(--color-bg-elevated)]`}
                    >
                      <Icon name="brand_discord" size={18} />
                      Connect Discord
                    </button>
                  )}

                  <div style={{ borderTop: '1px solid var(--color-divider)' }} />

                  {/* Appearance */}
                  <button
                    role="menuitem"
                    onClick={cycleTheme}
                    className={`${menuItemBase} text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)]`}
                  >
                    <Icon name={theme === 'dark' ? 'ic_theme_dark' : 'ic_theme_light'} size={18} />
                    <span className="flex-1 text-left">Appearance</span>
                    <span className="t-fine-print text-[var(--color-text-secondary)] ml-auto">{themeLabel}</span>
                  </button>

                  {/* Help / FAQ — lives on the marketing site, so open it in a new tab */}
                  <a
                    role="menuitem"
                    href={getMarketingHref('/faq')}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMenuOpen(false)}
                    className={`${menuItemBase} text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)]`}
                  >
                    <Icon name="ic_help" size={18} />
                    Help / FAQ
                  </a>

                  <div style={{ borderTop: '1px solid var(--color-divider)' }} />

                  {/* Sign Out */}
                  <button
                    role="menuitem"
                    onClick={() => { setShowSignOut(true); setMenuOpen(false) }}
                    className={`${menuItemBase} text-danger hover:bg-danger/10`}
                  >
                    <Icon name="ic_sign_out" size={18} />
                    Sign Out
                  </button>
                </div>
              </>
            )}
          </div>
          </div>
        </div>
      </header>

      <SignOutModal isOpen={showSignOut} onClose={() => setShowSignOut(false)} />
      <EditProfileModal
        isOpen={showEditProfile}
        onClose={() => setShowEditProfile(false)}
        onProfileUpdated={() => { refreshMemberData(); setShowEditProfile(false) }}
        onError={(err) => console.error('Profile update error:', err)}
        currentMember={member}
      />
      <DiscordLinkModal isOpen={showDiscordLink} onClose={() => setShowDiscordLink(false)} />
    </>
  )
}
