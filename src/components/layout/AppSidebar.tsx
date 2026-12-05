import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTheme } from '../../contexts/ThemeContext'
import { getAvatarUrl } from '../../supabase'
import { getMarketingHref } from '../../utils/domainNav'
import { VERSION } from '../../version'
import SignOutModal from '../modals/SignOutModal'
import DiscordLinkModal from '../modals/DiscordLinkModal'
import Avatar from '../ui/Avatar'
import Icon, { type IconName } from '../ui/Icon'

// ─── Nav items config ─────────────────────────────────────────────────────────

const NAV: Array<{ label: string; base: string; icon: IconName; iconOutlined: IconName }> = [
  { label: 'Me',    base: '/me',    icon: 'ic_profile', iconOutlined: 'ic_profile_outlined' },
  { label: 'Clubs', base: '/clubs', icon: 'ic_club',    iconOutlined: 'ic_club_outlined' },
  { label: 'Books', base: '/books', icon: 'ic_book',    iconOutlined: 'ic_book_outlined' },
]

function getClubsTo(): string {
  return '/clubs'
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AppSidebar() {
  const { member, isOnline } = useAuth()
  const { resolvedTheme, setTheme } = useTheme()

  const toggleTheme = () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
  const themeLabel = resolvedTheme === 'dark' ? 'Dark' : 'Light'
  const location = useLocation()
  const [showSignOutModal, setShowSignOutModal] = useState(false)
  const [showDiscordLinkModal, setShowDiscordLinkModal] = useState(false)

  return (
    <>
      <aside className={`hidden lg:flex flex-col fixed ${isOnline ? 'top-0' : 'top-9'} left-0 bottom-0 w-[220px] bg-[var(--color-bg-raised)] border-r border-[var(--color-divider)] z-30`}>
        {/* Brand */}
        <a
          href={getMarketingHref()}
          className="flex items-center px-5 h-16 shrink-0 hover:opacity-80 transition-opacity"
        >
          <img src="/kluvs-lockup-dark.svg" alt="Kluvs" className="h-6 w-auto dark:hidden" />
          <img src="/kluvs-lockup-light.svg" alt="Kluvs" className="h-6 w-auto hidden dark:block" />
        </a>

        <hr className="border-t border-[var(--color-divider)] mx-4 mb-2" />

        {/* Profile card */}
        <Link
          to="/me"
          className="flex items-center gap-2.5 mx-3 px-3 py-2.5 rounded-lg hover:bg-[var(--color-bg-elevated)] transition-colors"
        >
          <Avatar
            name={member?.name ?? '?'}
            userId={String(member?.id ?? '0')}
            imageUrl={member?.avatar_path ? getAvatarUrl(member.avatar_path) : null}
            size="md"
            isOwn
          />
          <div className="min-w-0">
            <p className="t-label text-[var(--color-text-primary)] truncate">
              {member?.name ?? 'User'}
            </p>
            {member?.handle && (
              <p className="t-fine-print text-[var(--color-text-secondary)] truncate">
                {member.handle.startsWith('@') ? member.handle : `@${member.handle}`}
              </p>
            )}
          </div>
        </Link>

        <hr className="border-t border-[var(--color-divider)] mx-4 my-2" />

        {/* Primary nav */}
        <nav className="flex flex-col gap-0.5 px-3" aria-label="Main navigation">
          {NAV.map(({ label, base, icon, iconOutlined }) => {
            const active = location.pathname.startsWith(base)
            const to = label === 'Clubs' ? getClubsTo() : base
            return (
              <Link
                key={label}
                to={to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg t-label transition-colors ${
                  active
                    ? 'text-primary bg-[rgba(209,109,48,0.12)] shadow-[inset_3px_0_0_var(--color-primary)]'
                    : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)]'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon name={active ? icon : iconOutlined} />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Footer actions */}
        <div className="border-t border-dashed border-[var(--color-divider)] p-3 space-y-0.5">
          {/* Connect Discord — only shown when not yet linked */}
          {!member?.discord_id && (
            <button
              onClick={() => setShowDiscordLinkModal(true)}
              className="t-label flex items-center gap-2.5 w-full px-2 py-2 rounded-lg text-discord hover:bg-[var(--color-bg-elevated)] transition-colors"
            >
              <Icon name="brand_discord" />
              Connect Discord
            </button>
          )}

          {/* Help / FAQ — lives on the marketing site, so open it in a new tab */}
          <a
            href={getMarketingHref('/faq')}
            target="_blank"
            rel="noopener noreferrer"
            className="t-label flex items-center gap-2.5 w-full px-2 py-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)] transition-colors"
          >
            <Icon name="ic_help" />
            Help / FAQ
          </a>

          {/* Theme toggle */}
          <button
            onClick={toggleTheme}
            className="t-label flex items-center gap-2.5 w-full px-2 py-2 rounded-lg text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-bg-elevated)] transition-colors"
            aria-label={`Theme: ${themeLabel}. Click to change.`}
          >
            <Icon name={resolvedTheme === 'dark' ? 'ic_theme_dark' : 'ic_theme_light'} />
            {themeLabel}
          </button>

          {/* Sign out */}
          <button
            onClick={() => setShowSignOutModal(true)}
            className="t-label flex items-center gap-2.5 w-full px-2 py-2 rounded-lg text-[var(--color-text-secondary)] hover:text-danger hover:bg-[var(--color-bg-elevated)] transition-colors"
          >
            <Icon name="ic_sign_out" />
            Sign Out
          </button>

          {/* Version */}
          <p className="t-fine-print px-2 pt-1 text-[var(--color-text-secondary)] opacity-50">v{VERSION}</p>
        </div>
      </aside>

      <SignOutModal isOpen={showSignOutModal} onClose={() => setShowSignOutModal(false)} />
      <DiscordLinkModal isOpen={showDiscordLinkModal} onClose={() => setShowDiscordLinkModal(false)} />
    </>
  )
}

