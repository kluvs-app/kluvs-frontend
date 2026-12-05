import { Outlet, NavLink } from 'react-router-dom'
import AppSidebar from './AppSidebar'
import MobileTopBar from './MobileTopBar'
import { useAuth } from '../../contexts/AuthContext'
import { MobileTopBarProvider } from '../../contexts/MobileTopBarContext'
import Icon, { type IconName } from '../ui/Icon'

const TABS: Array<{ to: string; label: string; icon: IconName; iconOutlined: IconName }> = [
  { to: '/me', label: 'Me', icon: 'ic_profile', iconOutlined: 'ic_profile_outlined' },
  { to: '/clubs', label: 'Clubs', icon: 'ic_club', iconOutlined: 'ic_club_outlined' },
  { to: '/books', label: 'Books', icon: 'ic_book', iconOutlined: 'ic_book_outlined' },
]

export default function AppShell() {
  const { isOnline } = useAuth()

  return (
    <MobileTopBarProvider>
    <div className="min-h-screen bg-[var(--color-bg)]">
      {!isOnline && (
        <div
          className="flex items-center justify-center gap-2 py-2 px-4"
          style={{ background: 'var(--color-bg-raised)', borderBottom: '1px solid var(--color-divider)' }}
          role="status"
          aria-live="polite"
        >
          <Icon name="ic_offline" size={16} className="text-[var(--color-text-meta)]" />
          <span className="t-label" style={{ color: 'var(--color-text-meta)' }}>
            You're offline. Content may be out of date.
          </span>
        </div>
      )}
      {/* Mobile top bar */}
      <MobileTopBar />

      {/* Desktop sidebar */}
      <AppSidebar />

      {/* Main content — offset right on desktop, clear bottom on mobile */}
      <main className="lg:pl-[220px] pt-14 lg:pt-0 pb-16 lg:pb-0">
        <Outlet />
      </main>

      {/* Mobile bottom tab bar */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-[var(--color-bg-raised)] border-t border-[var(--color-divider)] flex items-center justify-around"
        aria-label="Main navigation"
      >
        {TABS.map(({ to, label, icon, iconOutlined }) => (
          <NavLink
            key={to}
            to={to}
            end={false}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 px-5 py-1 rounded-lg transition-colors ${
                isActive ? 'text-primary' : 'text-[var(--color-text-secondary)]'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon name={isActive ? icon : iconOutlined} size={24} />
                <span className="t-fine-print text-inherit">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
    </MobileTopBarProvider>
  )
}
