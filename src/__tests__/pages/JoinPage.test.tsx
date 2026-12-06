import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ThemeProvider } from '../../contexts/ThemeContext'
import JoinPage from '../../pages/JoinPage'
import type { ClubPreview } from '../../types'

vi.mock('../../supabase', () => {
  const mockClient = {
    functions: { invoke: vi.fn() },
    auth: {
      getSession: vi.fn(),
      signInWithOAuth: vi.fn(),
    },
  }
  return {
    supabase: mockClient,
    invokeFunction: (...args: any[]) => mockClient.functions.invoke(...args),
    getAvatarUrl: (path: string) => `https://example.com/${path}`,
    KLUVS_CLIENT_HEADERS: { 'X-Kluvs-Client': 'web/test' },
  }
})

const mockRefreshMemberData = vi.fn()
vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ refreshMemberData: mockRefreshMemberData }),
}))

const mockFetch = vi.fn()
vi.stubGlobal('fetch', mockFetch)

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

/** A local date-time `days` from today at 7:00 PM. */
function daysFromNow(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  d.setHours(19, 0, 0, 0)
  return d.toISOString()
}

function makePreview(overrides: Partial<ClubPreview> = {}): ClubPreview {
  return {
    id: 'club-1',
    name: 'Book Lovers Club',
    member_count: 6,
    members_preview: [{ initials: 'MR' }, { initials: 'DO' }, { initials: 'AK' }],
    current_book: {
      title: 'The Remains of the Day',
      author: 'Kazuo Ishiguro',
      image_url: null,
    },
    next_discussion_at: daysFromNow(5),
    founded_date: '2024-03-01',
    ...overrides,
  }
}

function mockPreview(preview: ClubPreview) {
  mockFetch.mockResolvedValue({ ok: true, json: async () => ({ valid: true, club: preview }) })
}

const SESSION = { data: { session: { user: { id: 'user-1' }, access_token: 'token' } } }

function renderJoinPage(token = 'test-token-abc') {
  return render(
    <MemoryRouter initialEntries={[`/join/${token}`]}>
      <ThemeProvider>
        <Routes>
          <Route path="/join/:token" element={<JoinPage />} />
        </Routes>
      </ThemeProvider>
    </MemoryRouter>
  )
}

describe('JoinPage', () => {
  let mockSupabase: any

  beforeEach(async () => {
    const supabaseModule = await import('../../supabase')
    mockSupabase = supabaseModule.supabase as any
    sessionStorage.clear()

    mockPreview(makePreview())
    mockRefreshMemberData.mockResolvedValue(undefined)
    mockSupabase.auth.getSession.mockResolvedValue({ data: { session: null } })
    mockSupabase.auth.signInWithOAuth.mockResolvedValue({ data: {}, error: null })
    mockSupabase.functions.invoke.mockResolvedValue({ data: { success: true, club_id: 'club-1' }, error: null })
  })

  describe('Loading', () => {
    it('shows the spinner while the preview loads', () => {
      mockFetch.mockReturnValue(new Promise(() => {}))
      renderJoinPage()
      expect(document.querySelector('.kluvs-spinner')).toBeInTheDocument()
    })

    it('fetches the preview with the token and client headers', async () => {
      renderJoinPage('test-token-abc')
      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining('token=test-token-abc'),
          expect.objectContaining({
            headers: expect.objectContaining({ apikey: expect.any(String), 'X-Kluvs-Client': 'web/test' }),
          })
        )
      })
    })
  })

  describe('Invitation', () => {
    it('shows the club, its members, count line and current read with the next discussion', async () => {
      renderJoinPage()
      expect(await screen.findByText('Book Lovers Club')).toBeInTheDocument()
      expect(screen.getByText("You're invited to")).toBeInTheDocument()
      expect(screen.getByText('6 members · since 2024')).toBeInTheDocument()
      expect(screen.getByText('Now reading')).toBeInTheDocument()
      expect(screen.getByText('The Remains of the Day')).toBeInTheDocument()
      expect(screen.getByText('Kazuo Ishiguro')).toBeInTheDocument()
      expect(screen.getByText(/ at 7:00 PM$/)).toBeInTheDocument()
      expect(screen.getByText('· next discussion, in 5 days')).toBeInTheDocument()
    })

    it('reads "Tomorrow at …" for a discussion tomorrow', async () => {
      mockPreview(makePreview({ next_discussion_at: daysFromNow(1) }))
      renderJoinPage()
      expect(await screen.findByText('Tomorrow at 7:00 PM')).toBeInTheDocument()
      expect(screen.getByText('· next discussion')).toBeInTheDocument()
    })

    it('shows "Between books" and no discussion without an active session', async () => {
      mockPreview(makePreview({ current_book: null, next_discussion_at: null }))
      renderJoinPage()
      expect(await screen.findByText('Between books')).toBeInTheDocument()
      expect(screen.getByText("They're picking what to read next.")).toBeInTheDocument()
      expect(screen.queryByText('Now reading')).not.toBeInTheDocument()
      expect(screen.queryByText(/next discussion/)).not.toBeInTheDocument()
    })

    it('leaves out the discussion line when none is scheduled', async () => {
      mockPreview(makePreview({ next_discussion_at: null }))
      renderJoinPage()
      expect(await screen.findByText('The Remains of the Day')).toBeInTheDocument()
      expect(screen.queryByText(/next discussion/)).not.toBeInTheDocument()
    })

    it('reads "1 member" and leaves out "since" without a founding date', async () => {
      mockPreview(makePreview({ member_count: 1, members_preview: [{ initials: 'MR' }], founded_date: null }))
      renderJoinPage()
      expect(await screen.findByText('1 member')).toBeInTheDocument()
    })
  })

  describe('Signed out', () => {
    it('shows the social sign-in buttons and the fine print', async () => {
      renderJoinPage()
      expect(await screen.findByRole('button', { name: /Continue with Discord/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeInTheDocument()
      expect(screen.getByText("Sign in and you'll join Book Lovers Club right away.")).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Join' })).not.toBeInTheDocument()
    })

    it('leaves without joining through "Not now"', async () => {
      const user = userEvent.setup()
      renderJoinPage()
      await user.click(await screen.findByRole('button', { name: 'Not now' }))
      expect(mockNavigate).toHaveBeenCalledWith('/')
      expect(mockSupabase.auth.signInWithOAuth).not.toHaveBeenCalled()
    })

    it.each(['discord', 'google'] as const)('signs in with %s and comes back to the invite', async provider => {
      const user = userEvent.setup()
      renderJoinPage('test-token-abc')
      await user.click(await screen.findByRole('button', { name: new RegExp(`Continue with ${provider}`, 'i') }))
      expect(mockSupabase.auth.signInWithOAuth).toHaveBeenCalledWith({
        provider,
        options: expect.objectContaining({ redirectTo: expect.stringContaining('/join/test-token-abc') }),
      })
    })

    it('joins on its own when the visitor comes back from signing in', async () => {
      const user = userEvent.setup()
      const { unmount } = renderJoinPage('test-token-abc')
      await user.click(await screen.findByRole('button', { name: /Continue with Discord/i }))
      unmount()

      mockSupabase.auth.getSession.mockResolvedValue(SESSION)
      renderJoinPage('test-token-abc')
      await waitFor(() => {
        expect(mockSupabase.functions.invoke).toHaveBeenCalledWith(
          'join',
          expect.objectContaining({ method: 'POST', body: { token: 'test-token-abc' } })
        )
        expect(mockNavigate).toHaveBeenCalledWith('/clubs/club-1', { replace: true })
      })
    })
  })

  describe('Signed in', () => {
    beforeEach(() => {
      mockSupabase.auth.getSession.mockResolvedValue(SESSION)
    })

    it('shows a focused Join instead of the social buttons, and does not join on its own', async () => {
      renderJoinPage()
      const join = await screen.findByRole('button', { name: 'Join' })
      expect(join).toHaveFocus()
      expect(screen.queryByRole('button', { name: /Continue with Discord/i })).not.toBeInTheDocument()
      expect(screen.queryByText(/Sign in and you'll join/)).not.toBeInTheDocument()
      expect(mockSupabase.functions.invoke).not.toHaveBeenCalled()
    })

    it('joins and opens the club', async () => {
      const user = userEvent.setup()
      renderJoinPage()
      await user.click(await screen.findByRole('button', { name: 'Join' }))
      await waitFor(() => {
        expect(mockNavigate).toHaveBeenCalledWith('/clubs/club-1', { replace: true })
      })
      expect(mockRefreshMemberData).toHaveBeenCalled()
    })

    it('shows "Joining…" while the join is in flight', async () => {
      const user = userEvent.setup()
      mockSupabase.functions.invoke.mockReturnValue(new Promise(() => {}))
      renderJoinPage()
      await user.click(await screen.findByRole('button', { name: 'Join' }))
      expect(screen.getByRole('button', { name: /Joining…/ })).toBeDisabled()
    })

    it('keeps the page and shows an error when already a member', async () => {
      const user = userEvent.setup()
      mockSupabase.functions.invoke.mockResolvedValue({ data: null, error: new Error('Already a member') })
      renderJoinPage()
      await user.click(await screen.findByRole('button', { name: 'Join' }))
      expect(await screen.findByRole('alert')).toHaveTextContent("You're already in Book Lovers Club.")
      expect(screen.getByText('Book Lovers Club')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Join' })).toBeEnabled()
      expect(mockNavigate).not.toHaveBeenCalled()
    })

    it('keeps the page and shows the reason for other join failures', async () => {
      const user = userEvent.setup()
      mockSupabase.functions.invoke.mockResolvedValue({ data: null, error: new Error('Club is full') })
      renderJoinPage()
      await user.click(await screen.findByRole('button', { name: 'Join' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('Club is full')
      expect(screen.getByRole('button', { name: 'Join' })).toBeInTheDocument()
    })

    it('leaves without joining through "Not now"', async () => {
      const user = userEvent.setup()
      renderJoinPage()
      await user.click(await screen.findByRole('button', { name: 'Not now' }))
      expect(mockNavigate).toHaveBeenCalledWith('/')
      expect(mockSupabase.functions.invoke).not.toHaveBeenCalled()
    })
  })

  describe('Invite does not work', () => {
    it.each(['Invalid or expired invite', 'Club not found'])('shows the invalid invite state for 404 "%s"', async error => {
      mockFetch.mockResolvedValue({ ok: false, status: 404, json: async () => ({ success: false, error }) })
      renderJoinPage()
      expect(await screen.findByText("This invite doesn't open.")).toBeInTheDocument()
      expect(screen.getByText('It may have expired or been used up. Ask the club for a fresh link.')).toBeInTheDocument()
      expect(document.querySelector('img[src="/illustrations/invite-invalid.png"]')).toBeInTheDocument()
      expect(screen.getAllByRole('button')).toHaveLength(1)
    })

    it('goes to Kluvs from the invalid invite state', async () => {
      const user = userEvent.setup()
      mockFetch.mockResolvedValue({ ok: false, status: 404, json: async () => ({ success: false, error: 'x' }) })
      renderJoinPage()
      await user.click(await screen.findByRole('button', { name: 'Go to Kluvs' }))
      expect(mockNavigate).toHaveBeenCalledWith('/')
    })

    it('shows the invalid invite state when the preview is not valid', async () => {
      mockFetch.mockResolvedValue({ ok: true, json: async () => ({ valid: false }) })
      renderJoinPage()
      expect(await screen.findByText("This invite doesn't open.")).toBeInTheDocument()
    })
  })

  describe("Can't reach the club", () => {
    it('shows the connection error and retries', async () => {
      const user = userEvent.setup()
      mockFetch.mockRejectedValueOnce(new Error('Network error'))
      renderJoinPage()
      expect(await screen.findByText("Can't reach the club.")).toBeInTheDocument()
      expect(screen.getByText('Check your connection and try again.')).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Retry' }))
      expect(await screen.findByText('Book Lovers Club')).toBeInTheDocument()
    })
  })

  describe('Layout', () => {
    it('renders the header without the Open Kluvs button when signed out', async () => {
      renderJoinPage()
      await screen.findByText('Book Lovers Club')
      expect(document.querySelectorAll('img[alt="Kluvs"]').length).toBeGreaterThan(0)
      expect(screen.queryByRole('link', { name: /Open Kluvs/i })).not.toBeInTheDocument()
    })

    it('shows the Open Kluvs button in the header when signed in', async () => {
      mockSupabase.auth.getSession.mockResolvedValue(SESSION)
      renderJoinPage()
      expect(await screen.findByRole('link', { name: /Open Kluvs/i })).toBeInTheDocument()
    })
  })
})
