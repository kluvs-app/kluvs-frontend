import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '../utils/test-utils'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import ClubLayout from '../../pages/ClubLayout'
import DiscussionPage from '../../pages/DiscussionPage'
import { FunctionError } from '../../supabase'
import type { DiscussionDetail } from '../../types'
import { mockAdminMember, mockRegularMember, mockClub, mockDiscussion } from '../utils/mocks'

vi.mock('../../supabase', () => {
  const mockClient = {
    auth: { getSession: vi.fn(), signInWithOAuth: vi.fn(), signOut: vi.fn(), onAuthStateChange: vi.fn() },
    functions: { invoke: vi.fn() },
  }
  class FunctionError extends Error {
    readonly status: number
    constructor(message: string, status: number) {
      super(message)
      this.status = status
    }
  }
  return {
    supabase: mockClient,
    FunctionError,
    invokeFunction: (...args: any[]) => mockClient.functions.invoke(...args),
    getAvatarUrl: (path: string) => `https://example.com/${path}`,
  }
})

vi.mock('../../components/modals/DiscussionModal', () => ({
  default: ({ isOpen, onDiscussionSaved, onClose, editingDiscussion }: any) => isOpen ? (
    <div role="dialog" data-testid="discussion-modal">
      <span data-testid="discussion-being-edited">{editingDiscussion?.id}</span>
      <button onClick={() => { onClose(); onDiscussionSaved() }} data-testid="modal-discussion-save">Save</button>
    </div>
  ) : null,
}))
vi.mock('../../components/modals/DeleteDiscussionModal', () => ({
  default: ({ isOpen, onDiscussionDeleted, onClose }: any) => isOpen ? (
    <div role="dialog" data-testid="delete-discussion-modal">
      <button onClick={() => { onClose(); onDiscussionDeleted() }} data-testid="modal-discussion-delete">Confirm</button>
    </div>
  ) : null,
}))

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

const mockSetTopBar = vi.fn()
vi.mock('../../contexts/MobileTopBarContext', () => ({
  useMobileTopBar: () => ({ setTopBar: mockSetTopBar, resetTopBar: vi.fn(), state: {} }),
}))

const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

const makeDetail = (overrides: Partial<DiscussionDetail> = {}): DiscussionDetail => ({
  ...mockDiscussion,
  scheduled_at: futureDate,
  club_id: 'club-1',
  book: { id: 1, title: 'The Great Gatsby', page_count: 180, image_url: null },
  my_role: 'admin',
  attendance: {
    my_status: null,
    responses: [{ member_id: 3, name: 'Jane Smith', status: 'yes' }],
    total_members: 3,
  },
  my_note: null,
  ...overrides,
})

let mockSupabase: any
let detail: DiscussionDetail
let signedInMember = mockAdminMember

beforeEach(async () => {
  const mod = await import('../../supabase')
  mockSupabase = (mod.supabase as any)
  vi.clearAllMocks()
  mockNavigate.mockReset()
  detail = makeDetail()
  signedInMember = mockAdminMember

  mockSupabase.auth.getSession.mockResolvedValue({
    data: { session: { user: { id: 'admin-user-id', email: 'admin@example.com' } } },
    error: null,
  })
  mockSupabase.auth.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  })
  mockSupabase.functions.invoke.mockImplementation((endpoint: string) => {
    if (endpoint.includes('member?user_id=')) return Promise.resolve({ data: signedInMember, error: null })
    if (endpoint.startsWith('discussion?id=')) return Promise.resolve({ data: detail, error: null })
    if (endpoint.startsWith('club?id=')) return Promise.resolve({ data: mockClub, error: null })
    return Promise.resolve({ data: null, error: null })
  })
})

function renderPage(path = '/clubs/club-1/discussions/discussion-1', from?: string) {
  // With `from`, the page is opened from another in-app page, so there is history to go back to
  const entries = from ? [from, path] : [path]
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <Routes>
        <Route path="/clubs/:slug" element={<ClubLayout />}>
          <Route path="discussions/:discussionId" element={<DiscussionPage />} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}

const endpoints = () => mockSupabase.functions.invoke.mock.calls.map(([e]: [string]) => e)

describe('DiscussionPage', () => {
  describe('Loading', () => {
    it('shows the spinner in the content pane while the discussion loads', async () => {
      mockSupabase.functions.invoke.mockImplementation((endpoint: string) => {
        if (endpoint.includes('member?user_id=')) return Promise.resolve({ data: signedInMember, error: null })
        if (endpoint.startsWith('club?id=')) return Promise.resolve({ data: mockClub, error: null })
        if (endpoint.startsWith('discussion?id=')) return new Promise(() => {})
        return Promise.resolve({ data: null, error: null })
      })
      renderPage()
      expect(await screen.findByText(/loading discussion/i)).toBeInTheDocument()
    })


    it('loads the discussion with one GET /discussion call and renders details, attendance and notes', async () => {
      renderPage()

      expect(await screen.findByRole('heading', { level: 1, name: mockDiscussion.title })).toBeInTheDocument()
      expect(screen.getByText('Discussion')).toBeInTheDocument()
      expect(screen.getByText('Discord Voice Channel')).toBeInTheDocument()
      expect(screen.getAllByText('The Great Gatsby').length).toBeGreaterThan(0)
      expect(screen.getAllByText('Are you going?').length).toBeGreaterThan(0)
      expect(screen.getByRole('textbox', { name: /my notes/i })).toBeInTheDocument()
      expect(screen.getByText('Only you can see your notes.')).toBeInTheDocument()

      const discussionCalls = endpoints().filter((e: string) => e.startsWith('discussion'))
      expect(discussionCalls).toEqual(['discussion?id=discussion-1'])
    })

    it('matches roster answers to club members for handles', async () => {
      renderPage()
      await screen.findByRole('heading', { level: 1 })
      // Web column lists everyone (1 answer ≤ 7) with the member's handle
      expect(screen.getAllByText('@jane_smith').length).toBeGreaterThan(0)
    })

    it('seeds My Notes from my_note', async () => {
      detail = makeDetail({
        my_note: {
          id: 'note-1', discussion_id: 'discussion-1', member_id: 1, content: 'Bring snacks',
          visibility: 'private', created_at: futureDate, updated_at: futureDate,
        },
      })
      renderPage()
      expect(await screen.findByRole('textbox', { name: /my notes/i })).toHaveValue('Bring snacks')
    })

    it('sets the mobile top bar back to the club when opened directly', async () => {
      renderPage()
      await waitFor(() => expect(mockSetTopBar).toHaveBeenCalledWith({
        title: mockDiscussion.title,
        backLabel: mockClub.name,
        onBack: expect.any(Function),
      }))
    })

    it('labels the mobile top bar back as Back when opened from another page', async () => {
      renderPage(undefined, '/me')
      await waitFor(() => expect(mockSetTopBar).toHaveBeenCalledWith({
        title: mockDiscussion.title,
        backLabel: 'Back',
        onBack: expect.any(Function),
      }))
    })
  })

  describe('Back', () => {
    it('goes back in history when opened from another page', async () => {
      const user = userEvent.setup()
      renderPage(undefined, '/me')
      await user.click(await screen.findByRole('button', { name: 'Back' }))
      expect(mockNavigate).toHaveBeenCalledWith(-1)
    })

    it('goes to the club when there is no history (a shared link)', async () => {
      const user = userEvent.setup()
      renderPage()
      await user.click(await screen.findByRole('button', { name: 'Back' }))
      expect(mockNavigate).toHaveBeenCalledWith('/clubs/club-1')
    })
  })

  describe('Redirects and errors', () => {
    it('redirects to the club on a 404', async () => {
      mockSupabase.functions.invoke.mockImplementation((endpoint: string) => {
        if (endpoint.includes('member?user_id=')) return Promise.resolve({ data: mockAdminMember, error: null })
        if (endpoint.startsWith('discussion?id=')) {
          return Promise.resolve({ data: null, error: new FunctionError('Discussion not found', 404) })
        }
        if (endpoint.startsWith('club?id=')) return Promise.resolve({ data: mockClub, error: null })
        return Promise.resolve({ data: null, error: null })
      })
      renderPage()
      await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/clubs/club-1', { replace: true }))
    })

    it('redirects to the right club when the discussion belongs to another one', async () => {
      detail = makeDetail({ club_id: 'club-2' })
      renderPage()
      await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith(
        '/clubs/club-2/discussions/discussion-1', { replace: true }
      ))
    })

    it('shows an error state with retry for other failures', async () => {
      mockSupabase.functions.invoke.mockImplementation((endpoint: string) => {
        if (endpoint.includes('member?user_id=')) return Promise.resolve({ data: mockAdminMember, error: null })
        if (endpoint.startsWith('discussion?id=')) {
          return Promise.resolve({ data: null, error: new FunctionError('Not a member of this club', 403) })
        }
        return Promise.resolve({ data: mockClub, error: null })
      })
      renderPage()
      expect(await screen.findByText('Not a member of this club')).toBeInTheDocument()
      expect(mockNavigate).not.toHaveBeenCalled()
    })
  })

  describe('Role gating', () => {
    it('shows Edit and Delete for owners and admins', async () => {
      const user = userEvent.setup()
      renderPage()
      await screen.findByRole('heading', { level: 1 })

      await user.click(screen.getByRole('button', { name: /open menu/i }))
      expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
    })

    it('shows no overflow menu for members', async () => {
      signedInMember = mockRegularMember
      detail = makeDetail({ my_role: 'member' })
      renderPage()
      await screen.findByRole('heading', { level: 1 })

      expect(screen.queryByRole('button', { name: /open menu/i })).not.toBeInTheDocument()
    })

    it('edits with the discussion modal and refreshes the details', async () => {
      const user = userEvent.setup()
      renderPage()
      await screen.findByRole('heading', { level: 1 })

      await user.click(screen.getByRole('button', { name: /open menu/i }))
      await user.click(screen.getByRole('button', { name: 'Edit' }))
      expect(screen.getByTestId('discussion-being-edited')).toHaveTextContent('discussion-1')

      detail = makeDetail({ title: 'Renamed discussion' })
      await user.click(screen.getByTestId('modal-discussion-save'))
      expect(await screen.findByRole('heading', { level: 1, name: 'Renamed discussion' })).toBeInTheDocument()
    })

    it('lands on the club page after a delete', async () => {
      const user = userEvent.setup()
      renderPage()
      await screen.findByRole('heading', { level: 1 })

      await user.click(screen.getByRole('button', { name: /open menu/i }))
      await user.click(screen.getByRole('button', { name: 'Delete' }))
      await user.click(screen.getByTestId('modal-discussion-delete'))

      expect(mockNavigate).toHaveBeenCalledWith('/clubs/club-1', { replace: true })
    })
  })

  describe('RSVP', () => {
    it('posts the answer and patches attendance in place without reloading', async () => {
      const user = userEvent.setup()
      renderPage()
      await screen.findByRole('heading', { level: 1 })

      const [yes] = screen.getAllByRole('button', { name: /rsvp yes/i })
      await user.click(yes)

      expect(mockSupabase.functions.invoke).toHaveBeenCalledWith(
        'discussion-attendance',
        expect.objectContaining({ method: 'POST', body: { discussion_id: 'discussion-1', status: 'yes' } })
      )
      await waitFor(() => {
        screen.getAllByRole('button', { name: /rsvp yes/i }).forEach(b =>
          expect(b).toHaveAttribute('aria-pressed', 'true')
        )
      })
      expect(screen.getAllByText('2 going').length).toBeGreaterThan(0)
      expect(endpoints().filter((e: string) => e.startsWith('discussion?id='))).toHaveLength(1)
    })

    it('clears the answer with a DELETE when the current one is selected again', async () => {
      const user = userEvent.setup()
      detail = makeDetail({
        attendance: {
          my_status: 'maybe',
          responses: [{ member_id: 1, name: 'Admin User', status: 'maybe' }],
          total_members: 3,
        },
      })
      renderPage()
      await screen.findByRole('heading', { level: 1 })

      await user.click(screen.getAllByRole('button', { name: /rsvp maybe/i })[0])

      expect(mockSupabase.functions.invoke).toHaveBeenCalledWith(
        'discussion-attendance?discussion_id=discussion-1',
        expect.objectContaining({ method: 'DELETE' })
      )
      expect((await screen.findAllByText('Be the first to answer.')).length).toBeGreaterThan(0)
    })

    it('rolls back and shows an error when the answer fails to save', async () => {
      const user = userEvent.setup()
      const base = mockSupabase.functions.invoke.getMockImplementation()
      mockSupabase.functions.invoke.mockImplementation((endpoint: string, options: any) => {
        if (endpoint === 'discussion-attendance') return Promise.resolve({ data: null, error: new Error('RSVP failed') })
        return base(endpoint, options)
      })
      renderPage()
      await screen.findByRole('heading', { level: 1 })

      await user.click(screen.getAllByRole('button', { name: /rsvp yes/i })[0])

      expect(await screen.findByRole('alert')).toHaveTextContent('RSVP failed')
      screen.getAllByRole('button', { name: /rsvp yes/i }).forEach(b =>
        expect(b).toHaveAttribute('aria-pressed', 'false')
      )
    })
  })

  describe('Past discussion', () => {
    it('shows the past eyebrow, "Held on" and read-only attendance', async () => {
      detail = makeDetail({
        scheduled_at: '2024-06-15T19:30:00Z',
        attendance: {
          my_status: 'yes',
          responses: [{ member_id: 1, name: 'Admin User', status: 'yes' }],
          total_members: 3,
        },
      })
      renderPage()
      await screen.findByRole('heading', { level: 1 })

      expect(screen.getByText('Past Discussion')).toBeInTheDocument()
      expect(screen.getByText(/^Held on /)).toBeInTheDocument()
      expect(screen.getAllByText('You said you’d go').length).toBeGreaterThan(0)
      expect(screen.queryByRole('button', { name: /rsvp/i })).not.toBeInTheDocument()
      expect(screen.getAllByText('1 said yes').length).toBeGreaterThan(0)
    })

    it('says so when the member did not answer', async () => {
      detail = makeDetail({ scheduled_at: '2024-06-15T19:30:00Z' })
      renderPage()
      await screen.findByRole('heading', { level: 1 })

      expect(screen.getAllByText('You didn’t answer').length).toBeGreaterThan(0)
    })
  })

  describe('Roster', () => {
    it('opens the roster dialog from the attendance card', async () => {
      const user = userEvent.setup()
      renderPage()
      await screen.findByRole('heading', { level: 1 })

      await user.click(screen.getByRole('button', { name: /see everyone's answers/i }))
      const dialog = screen.getByRole('dialog')
      expect(within(dialog).getByText('Attendance · 1')).toBeInTheDocument()
      expect(within(dialog).getByText('Jane Smith')).toBeInTheDocument()
    })
  })
})
