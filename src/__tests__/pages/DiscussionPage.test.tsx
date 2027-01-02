import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, within, act } from '../utils/test-utils'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import ClubLayout from '../../pages/ClubLayout'
import DiscussionPage from '../../pages/DiscussionPage'
import { FunctionError } from '../../supabase'
import type { BoardFeedResponse, BoardPost, DiscussionDetail } from '../../types'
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

const makePost = (id: string, overrides: Partial<BoardPost> = {}): BoardPost => ({
  id,
  club_id: 'club-1',
  discussion_id: 'discussion-1',
  kind: 'post',
  content: `Post ${id}`,
  has_spoilers: false,
  author: { member_id: 3, name: 'Jane Smith', handle: 'jane_smith', avatar_path: null },
  created_at: new Date().toISOString(),
  edited_at: null,
  ...overrides,
})

const makeReady = (id: string, memberId: number, name: string): BoardPost => makePost(id, {
  kind: 'ready',
  content: null,
  author: { member_id: memberId, name, handle: name.toLowerCase().replace(' ', '_'), avatar_path: null },
})

let mockSupabase: any
let detail: DiscussionDetail
let feed: BoardFeedResponse
let signedInMember = mockAdminMember

beforeEach(async () => {
  const mod = await import('../../supabase')
  mockSupabase = (mod.supabase as any)
  vi.clearAllMocks()
  mockNavigate.mockReset()
  detail = makeDetail()
  feed = { posts: [], next_cursor: null, my_ready: false }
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
    if (endpoint.startsWith('board-post?discussion_id=')) return Promise.resolve({ data: feed, error: null })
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
      expect(screen.getByRole('textbox', { name: /my notes/i, hidden: true })).toBeInTheDocument()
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
      const user = userEvent.setup()
      renderPage()
      await user.click(await screen.findByRole('tab', { name: 'My Notes' }))
      expect(screen.getByRole('textbox', { name: /my notes/i })).toHaveValue('Bring snacks')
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
  describe('Tabs', () => {
    it('opens on the Board and switches to My Notes', async () => {
      const user = userEvent.setup()
      renderPage()
      const board = await screen.findByRole('tab', { name: 'Board' })
      expect(board).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByRole('tabpanel', { name: 'Board' })).toBeVisible()

      await user.click(screen.getByRole('tab', { name: 'My Notes' }))
      expect(screen.getByRole('tab', { name: 'My Notes' })).toHaveAttribute('aria-selected', 'true')
      expect(screen.getByRole('textbox', { name: /my notes/i })).toBeVisible()
    })
  })

  describe('Board', () => {
    const boardCalls = () => endpoints().filter((e: string) => e.startsWith('board-post?'))
    const withImpl = (override: (endpoint: string, options: any) => Promise<any> | undefined) => {
      const base = mockSupabase.functions.invoke.getMockImplementation()
      mockSupabase.functions.invoke.mockImplementation((endpoint: string, options: any) =>
        override(endpoint, options) ?? base(endpoint, options)
      )
    }

    it('requests the first page alongside the discussion, before the discussion has loaded', async () => {
      withImpl(endpoint => endpoint.startsWith('discussion?id=') ? new Promise(() => {}) : undefined)
      renderPage()
      await screen.findByText(/loading discussion/i)
      await waitFor(() => expect(boardCalls()).toEqual(['board-post?discussion_id=discussion-1&limit=20']))
    })

    it('shows the header and attendance while only the Board waits', async () => {
      withImpl(endpoint => endpoint.startsWith('board-post?') ? new Promise(() => {}) : undefined)
      renderPage()
      expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
      expect(screen.getAllByText('Are you going?').length).toBeGreaterThan(0)
      expect(screen.queryByText(/share a thought/i)).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /i’m ready/i })).not.toBeInTheDocument()
    })

    it('shows the empty state with the composer and Ready row', async () => {
      renderPage()
      expect(await screen.findByText('Start the conversation.')).toBeInTheDocument()
      expect(screen.getByText('Nobody has posted yet.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /share a thought/i })).toBeInTheDocument()
      expect(screen.getByText('Done the reading? Let the club know.')).toBeInTheDocument()
    })

    it('shows a section error with Retry and hides the composer and Ready row', async () => {
      const user = userEvent.setup()
      let fail = true
      withImpl(endpoint => endpoint.startsWith('board-post?')
        ? Promise.resolve(fail ? { data: null, error: new Error('Board is down') } : { data: feed, error: null })
        : undefined)
      renderPage()
      expect(await screen.findByText('Board is down')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /share a thought/i })).not.toBeInTheDocument()
      expect(screen.queryByText('Done the reading? Let the club know.')).not.toBeInTheDocument()
      // The rest of the screen still shows
      expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()

      fail = false
      await user.click(screen.getByRole('button', { name: 'Retry' }))
      expect(await screen.findByText('Start the conversation.')).toBeInTheDocument()
    })

    it('renders posts and Ready entries newest first and drops entries of unknown kinds', async () => {
      feed = {
        posts: [
          makePost('p1', { content: 'Loved chapter three' }),
          { ...makePost('x1', { content: 'A poll nobody can draw yet' }), kind: 'poll' } as unknown as BoardPost,
          makeReady('r1', 3, 'Jane Smith'),
        ],
        next_cursor: null,
        my_ready: false,
      }
      renderPage()
      expect(await screen.findByText('Loved chapter three')).toBeInTheDocument()
      expect(screen.getByText('is ready for this discussion')).toBeInTheDocument()
      expect(screen.queryByText('A poll nobody can draw yet')).not.toBeInTheDocument()
      expect(within(screen.getByRole('list', { name: 'Board' })).getAllByRole('listitem')).toHaveLength(2)
    })

    describe('paging', () => {
      let observerCallback: IntersectionObserverCallback | null
      const original = global.IntersectionObserver

      beforeEach(() => {
        observerCallback = null
        global.IntersectionObserver = class {
          constructor(cb: IntersectionObserverCallback) { observerCallback = cb }
          observe = vi.fn()
          unobserve = vi.fn()
          disconnect = vi.fn()
        } as any
      })
      afterEach(() => { global.IntersectionObserver = original })

      const scrollToEnd = async () => {
        // The observer is set up in an effect, which can run after the posts are on screen.
        await waitFor(() => expect(observerCallback).not.toBeNull())
        await act(async () => {
          observerCallback!([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
        })
      }

      it('loads the next page at the end of the feed, skips duplicates and stops on the last page', async () => {
        withImpl(endpoint => {
          if (!endpoint.startsWith('board-post?')) return undefined
          return Promise.resolve(endpoint.includes('cursor=c1')
            ? { data: { posts: [makePost('p2'), makePost('p3')], next_cursor: null, my_ready: false }, error: null }
            : { data: { posts: [makePost('p1'), makePost('p2')], next_cursor: 'c1', my_ready: false }, error: null })
        })
        renderPage()
        expect(await screen.findByText('Post p1')).toBeInTheDocument()
        expect(screen.getByTestId('board-sentinel')).toBeInTheDocument()

        await scrollToEnd()
        expect(await screen.findByText('Post p3')).toBeInTheDocument()
        expect(boardCalls()).toEqual([
          'board-post?discussion_id=discussion-1&limit=20',
          'board-post?discussion_id=discussion-1&limit=20&cursor=c1',
        ])
        expect(screen.getAllByText('Post p2')).toHaveLength(1)
        expect(screen.queryByTestId('board-sentinel')).not.toBeInTheDocument()
      })

      it('offers a Retry when the next page fails', async () => {
        const user = userEvent.setup()
        let failMore = true
        withImpl(endpoint => {
          if (!endpoint.startsWith('board-post?')) return undefined
          if (endpoint.includes('cursor=c1')) {
            return Promise.resolve(failMore
              ? { data: null, error: new Error('nope') }
              : { data: { posts: [makePost('p2')], next_cursor: null, my_ready: false }, error: null })
          }
          return Promise.resolve({ data: { posts: [makePost('p1')], next_cursor: 'c1', my_ready: false }, error: null })
        })
        renderPage()
        await screen.findByText('Post p1')
        await scrollToEnd()
        expect(await screen.findByText('Couldn’t load more posts.')).toBeInTheDocument()

        failMore = false
        await user.click(screen.getByRole('button', { name: 'Retry' }))
        expect(await screen.findByText('Post p2')).toBeInTheDocument()
      })
    })

    describe('Ready', () => {
      it('marks the member ready and puts their entry at the top', async () => {
        const user = userEvent.setup()
        feed = { posts: [makePost('p1')], next_cursor: null, my_ready: false }
        withImpl((endpoint, options) => endpoint === 'discussion-ready' && options?.method === 'POST'
          ? Promise.resolve({ data: makeReady('r-me', 1, 'Admin User'), error: null })
          : undefined)
        renderPage()
        await user.click(await screen.findByRole('button', { name: /i’m ready/i }))

        expect(mockSupabase.functions.invoke).toHaveBeenCalledWith(
          'discussion-ready',
          expect.objectContaining({ method: 'POST', body: { discussion_id: 'discussion-1' } })
        )
        const items = await waitFor(() => {
          const li = within(screen.getByRole('list', { name: 'Board' })).getAllByRole('listitem')
          expect(li).toHaveLength(2)
          return li
        })
        expect(items[0]).toHaveTextContent('You are ready for this discussion')
        expect(screen.getByRole('button', { pressed: true })).toHaveTextContent('Ready')
      })

      it('clears the member’s Ready entry when turned off', async () => {
        const user = userEvent.setup()
        feed = { posts: [makeReady('r-me', 1, 'Admin User'), makePost('p1')], next_cursor: null, my_ready: true }
        renderPage()
        await screen.findByText('You')
        await user.click(screen.getByRole('button', { pressed: true }))

        expect(mockSupabase.functions.invoke).toHaveBeenCalledWith(
          'discussion-ready?discussion_id=discussion-1',
          expect.objectContaining({ method: 'DELETE' })
        )
        await waitFor(() => expect(screen.queryByText('are ready for this discussion')).not.toBeInTheDocument())
        expect(screen.getByText('Post p1')).toBeInTheDocument()
      })

      it('reloads the discussion on a 409 and keeps the Board as it was', async () => {
        const user = userEvent.setup()
        feed = { posts: [makePost('p1')], next_cursor: null, my_ready: false }
        withImpl(endpoint => {
          if (endpoint === 'discussion-ready') {
            detail = makeDetail({ scheduled_at: '2024-06-15T19:30:00Z' })
            return Promise.resolve({ data: null, error: new FunctionError('Discussion has started', 409) })
          }
          return undefined
        })
        renderPage()
        await user.click(await screen.findByRole('button', { name: /i’m ready/i }))

        await waitFor(() => expect(endpoints().filter((e: string) => e.startsWith('discussion?id='))).toHaveLength(2))
        await waitFor(() => expect(screen.queryByText('Done the reading? Let the club know.')).not.toBeInTheDocument())
        expect(screen.getByText('Past Discussion')).toBeInTheDocument()
        expect(within(screen.getByRole('list', { name: 'Board' })).getAllByRole('listitem')).toHaveLength(1)
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      })

      it('hides the Ready row and uses the past tense once the discussion has happened', async () => {
        detail = makeDetail({ scheduled_at: '2024-06-15T19:30:00Z' })
        feed = { posts: [makeReady('r1', 3, 'Jane Smith'), makeReady('r-me', 1, 'Admin User')], next_cursor: null, my_ready: true }
        renderPage()
        expect(await screen.findByText('was ready for this discussion')).toBeInTheDocument()
        expect(screen.getByText('were ready for this discussion')).toBeInTheDocument()
        expect(screen.queryByText('Done the reading? Let the club know.')).not.toBeInTheDocument()
        // Posting stays open
        expect(screen.getByRole('button', { name: /share a thought/i })).toBeInTheDocument()
      })
    })

    describe('posting', () => {
      it('creates a post and puts it at the top', async () => {
        const user = userEvent.setup()
        feed = { posts: [makePost('p1')], next_cursor: null, my_ready: false }
        withImpl((endpoint, options) => endpoint === 'board-post' && options?.method === 'POST'
          ? Promise.resolve({
              data: makePost('new', {
                content: options.body.content,
                author: { member_id: 1, name: 'Admin User', handle: 'admin_handle', avatar_path: null },
              }),
              error: null,
            })
          : undefined)
        renderPage()
        await user.click(await screen.findByRole('button', { name: /share a thought/i }))
        await user.type(screen.getByRole('textbox', { name: 'New post' }), 'First impressions')
        await user.click(screen.getByRole('button', { name: 'Post' }))

        expect(mockSupabase.functions.invoke).toHaveBeenCalledWith('board-post', expect.objectContaining({
          method: 'POST',
          body: { discussion_id: 'discussion-1', content: 'First impressions', has_spoilers: false },
        }))
        await waitFor(() => {
          const items = within(screen.getByRole('list', { name: 'Board' })).getAllByRole('listitem')
          expect(items[0]).toHaveTextContent('First impressions')
        })
        expect(screen.queryByRole('textbox', { name: 'New post' })).not.toBeInTheDocument()
      })

      it('edits the author’s post in place', async () => {
        const user = userEvent.setup()
        const own = makePost('p-own', {
          content: 'Original',
          author: { member_id: 1, name: 'Admin User', handle: 'admin_handle', avatar_path: null },
        })
        feed = { posts: [makePost('p1'), own], next_cursor: null, my_ready: false }
        withImpl((endpoint, options) => endpoint === 'board-post' && options?.method === 'PUT'
          ? Promise.resolve({ data: { ...own, content: options.body.content, edited_at: new Date().toISOString() }, error: null })
          : undefined)
        renderPage()
        const article = await screen.findByRole('article', { name: 'Post by Admin User' })
        await user.click(within(article).getByRole('button', { name: 'Post options' }))
        await user.click(screen.getByRole('button', { name: 'Edit' }))

        const field = screen.getByRole('textbox', { name: 'Edit post' })
        expect(field).toHaveValue('Original')
        await user.clear(field)
        await user.type(field, 'Revised')
        await user.click(screen.getByRole('button', { name: 'Save' }))

        expect(mockSupabase.functions.invoke).toHaveBeenCalledWith('board-post', expect.objectContaining({
          method: 'PUT',
          body: { id: 'p-own', content: 'Revised', has_spoilers: false },
        }))
        const items = await waitFor(() => {
          const li = within(screen.getByRole('list', { name: 'Board' })).getAllByRole('listitem')
          expect(li[1]).toHaveTextContent('Revised')
          return li
        })
        expect(items[1]).toHaveTextContent('edited')
      })

      it('deletes a post after confirming', async () => {
        const user = userEvent.setup()
        feed = { posts: [makePost('p1'), makePost('p2')], next_cursor: null, my_ready: false }
        renderPage()
        const article = await screen.findAllByRole('article')
        await user.click(within(article[0]).getByRole('button', { name: 'Post options' }))
        await user.click(screen.getByRole('button', { name: 'Delete' }))
        await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete Post' }))

        expect(mockSupabase.functions.invoke).toHaveBeenCalledWith('board-post?id=p1', expect.objectContaining({ method: 'DELETE' }))
        await waitFor(() => expect(screen.queryByText('Post p1')).not.toBeInTheDocument())
        expect(screen.getByText('Post p2')).toBeInTheDocument()
      })
    })

    describe('overflow rules', () => {
      const own = (memberId: number, name: string) => makePost(`own-${memberId}`, {
        author: { member_id: memberId, name, handle: 'me', avatar_path: null },
      })

      it('gives members nothing on other people’s posts and Edit + Delete on their own', async () => {
        const user = userEvent.setup()
        signedInMember = mockRegularMember
        detail = makeDetail({ my_role: 'member' })
        feed = { posts: [makePost('p1'), own(2, 'Regular User'), makeReady('r1', 3, 'Jane Smith')], next_cursor: null, my_ready: false }
        renderPage()

        const others = await screen.findByRole('article', { name: 'Post by Jane Smith' })
        expect(within(others).queryByRole('button', { name: 'Post options' })).not.toBeInTheDocument()

        await user.click(within(screen.getByRole('article', { name: 'Post by Regular User' })).getByRole('button', { name: 'Post options' }))
        expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
        // One overflow on the Board: the member's own post (Ready entries never have one)
        expect(screen.getAllByRole('button', { name: 'Post options' })).toHaveLength(1)
      })

      it('gives owners and admins only Delete on other people’s posts', async () => {
        const user = userEvent.setup()
        feed = { posts: [makePost('p1'), makeReady('r1', 3, 'Jane Smith')], next_cursor: null, my_ready: false }
        renderPage()

        const others = await screen.findByRole('article', { name: 'Post by Jane Smith' })
        await user.click(within(others).getByRole('button', { name: 'Post options' }))
        expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
        expect(screen.getAllByRole('button', { name: 'Post options' })).toHaveLength(1)
      })
    })
  })
})
