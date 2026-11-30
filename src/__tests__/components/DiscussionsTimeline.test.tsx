import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render as rtlRender, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import userEvent from '@testing-library/user-event'
import DiscussionsTimeline from '../../components/DiscussionsTimeline'
import { mockClub, mockClub2 } from '../utils/mocks'
import { localPartsToScheduledAt } from '../../utils/dates'

// Rows link to the discussion page, so they need a router.
const render = (ui: React.ReactElement) => rtlRender(ui, { wrapper: MemoryRouter })

describe('DiscussionsTimeline', () => {
  const defaultProps = {
    selectedClub: mockClub,
    isAdmin: true,
    onAddDiscussion: vi.fn(),
    onEditDiscussion: vi.fn(),
    onDeleteDiscussion: vi.fn(),
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('Rendering', () => {
    it('should show DISCUSSIONS section label', () => {
      render(<DiscussionsTimeline {...defaultProps} />)

      expect(screen.getByText('DISCUSSIONS')).toBeInTheDocument()
    })

    it('should render all discussion titles', () => {
      render(<DiscussionsTimeline {...defaultProps} />)

      mockClub.active_session!.discussions!.forEach(discussion => {
        expect(screen.getByText(discussion.title)).toBeInTheDocument()
      })
    })

    it('should show discussion location when available', () => {
      render(<DiscussionsTimeline {...defaultProps} />)

      expect(screen.getByText('Discord Voice Channel')).toBeInTheDocument()
    })

    it('should not show location when missing', () => {
      render(<DiscussionsTimeline {...defaultProps} />)

      expect(screen.queryByText('Location TBD')).not.toBeInTheDocument()
    })
  })

  describe('No Active Session', () => {
    it('should show empty state message when no active session', () => {
      render(<DiscussionsTimeline {...defaultProps} selectedClub={mockClub2} />)

      expect(screen.getByText(/start a session first/i)).toBeInTheDocument()
    })

    it('should show Start Session button for admin when onStartSession is provided', () => {
      const onStartSession = vi.fn()
      render(<DiscussionsTimeline {...defaultProps} selectedClub={mockClub2} onStartSession={onStartSession} />)

      expect(screen.getByRole('button', { name: /start session/i })).toBeInTheDocument()
    })

    it('should not show Start Session button when onStartSession is not provided', () => {
      render(<DiscussionsTimeline {...defaultProps} selectedClub={mockClub2} />)

      expect(screen.queryByRole('button', { name: /start session/i })).not.toBeInTheDocument()
    })
  })

  describe('Empty Discussions', () => {
    it('should show empty state when no discussions', () => {
      const clubWithNoDiscussions = {
        ...mockClub,
        active_session: {
          ...mockClub.active_session!,
          discussions: [],
        },
      }

      render(<DiscussionsTimeline {...defaultProps} selectedClub={clubWithNoDiscussions} />)

      expect(screen.getByText('No discussions scheduled yet.')).toBeInTheDocument()
    })

    it('should show Schedule Discussion button for admin in empty state', () => {
      const clubWithNoDiscussions = {
        ...mockClub,
        active_session: {
          ...mockClub.active_session!,
          discussions: [],
        },
      }

      render(<DiscussionsTimeline {...defaultProps} selectedClub={clubWithNoDiscussions} isAdmin={true} />)

      expect(screen.getByRole('button', { name: /schedule discussion/i })).toBeInTheDocument()
    })
  })

  describe('Discussion Status', () => {
    it('should show UP NEXT label for the next upcoming discussion', () => {
      const futureDate1 = new Date()
      futureDate1.setMonth(futureDate1.getMonth() + 1)
      const futureDate2 = new Date()
      futureDate2.setMonth(futureDate2.getMonth() + 2)

      const clubWithFutureDiscussions = {
        ...mockClub,
        active_session: {
          ...mockClub.active_session!,
          discussions: [
            { id: 'disc-1', session_id: 'session-1', title: 'Next discussion', scheduled_at: futureDate1.toISOString(), location: 'Room A' },
            { id: 'disc-2', session_id: 'session-1', title: 'Later discussion', scheduled_at: futureDate2.toISOString(), location: 'Room B' },
          ],
        },
      }

      render(<DiscussionsTimeline {...defaultProps} selectedClub={clubWithFutureDiscussions} />)

      expect(screen.getByText('UP NEXT')).toBeInTheDocument()
    })

    it('should not show UP NEXT when all discussions are past', () => {
      render(<DiscussionsTimeline {...defaultProps} />)

      expect(screen.queryByText('UP NEXT')).not.toBeInTheDocument()
    })

    it('should apply reduced opacity to past discussion rows', () => {
      render(<DiscussionsTimeline {...defaultProps} />)

      const rows = document.querySelectorAll('.opacity-50')
      expect(rows.length).toBeGreaterThan(0)
    })
  })

  describe('Rows', () => {
    it('links each row to its discussion page', () => {
      render(<DiscussionsTimeline {...defaultProps} />)

      const link = screen.getByRole('link', { name: new RegExp(mockClub.active_session!.discussions[0].title) })
      expect(link).toHaveAttribute('href', `/clubs/${mockClub.id}/discussions/${mockClub.active_session!.discussions[0].id}`)
    })

    it('shows no attendance or note controls', () => {
      render(<DiscussionsTimeline {...defaultProps} isAdmin={false} />)

      expect(screen.queryByRole('button', { name: /rsvp/i })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /food for thought/i })).not.toBeInTheDocument()
    })
  })

  describe('Admin Controls', () => {
    it('should show Add button for admin', () => {
      render(<DiscussionsTimeline {...defaultProps} isAdmin={true} />)

      expect(screen.getByRole('button', { name: /^Add$/i })).toBeInTheDocument()
    })

    it('should hide Add button for non-admin', () => {
      render(<DiscussionsTimeline {...defaultProps} isAdmin={false} />)

      expect(screen.queryByRole('button', { name: /^Add$/i })).not.toBeInTheDocument()
    })

    it('should call onAddDiscussion when Add is clicked', async () => {
      const user = userEvent.setup()
      render(<DiscussionsTimeline {...defaultProps} isAdmin={true} />)

      await user.click(screen.getByRole('button', { name: /^Add$/i }))

      expect(defaultProps.onAddDiscussion).toHaveBeenCalledTimes(1)
    })

    it('should show kebab menus for admin', () => {
      render(<DiscussionsTimeline {...defaultProps} isAdmin={true} />)

      const menuButtons = screen.getAllByRole('button', { name: /open menu/i })
      expect(menuButtons.length).toBeGreaterThan(0)
    })

    it('should hide kebab menus for non-admin', () => {
      render(<DiscussionsTimeline {...defaultProps} isAdmin={false} />)

      expect(screen.queryAllByRole('button', { name: /open menu/i }).length).toBe(0)
    })

    it('should call onEditDiscussion when Edit is clicked in kebab menu', async () => {
      const user = userEvent.setup()
      render(<DiscussionsTimeline {...defaultProps} isAdmin={true} />)

      const menuButtons = screen.getAllByRole('button', { name: /open menu/i })
      await user.click(menuButtons[0])
      await user.click(screen.getByRole('button', { name: 'Edit' }))

      expect(defaultProps.onEditDiscussion).toHaveBeenCalledTimes(1)
    })

    it('should call onDeleteDiscussion when Delete is clicked in kebab menu', async () => {
      const user = userEvent.setup()
      render(<DiscussionsTimeline {...defaultProps} isAdmin={true} />)

      const menuButtons = screen.getAllByRole('button', { name: /open menu/i })
      await user.click(menuButtons[0])
      await user.click(screen.getByRole('button', { name: 'Delete' }))

      expect(defaultProps.onDeleteDiscussion).toHaveBeenCalledTimes(1)
    })
  })

  describe('Scheduled count', () => {
    it('should show the number of scheduled discussions', () => {
      render(<DiscussionsTimeline {...defaultProps} />)

      const count = mockClub.active_session!.discussions!.length
      expect(screen.getByText(`${count} scheduled`)).toBeInTheDocument()
    })
  })

  describe('Time display', () => {
    it('should show formatted time for a discussion', () => {
      const futureDate = new Date()
      futureDate.setMonth(futureDate.getMonth() + 1)
      const dateStr = futureDate.toISOString().split('T')[0]

      const clubWithTimedDiscussion = {
        ...mockClub,
        active_session: {
          ...mockClub.active_session!,
          discussions: [
            { id: 'disc-1', session_id: 'session-1', title: 'Timed Discussion', scheduled_at: localPartsToScheduledAt(dateStr, '19:30'), location: null },
          ],
        },
      }

      render(<DiscussionsTimeline {...defaultProps} selectedClub={clubWithTimedDiscussion} />)

      expect(screen.getByText('7:30 PM')).toBeInTheDocument()
    })

    it('should show midnight as 12:00 AM when no time was specified', () => {
      const futureDate = new Date()
      futureDate.setMonth(futureDate.getMonth() + 1)
      const dateStr = futureDate.toISOString().split('T')[0]

      const clubWithUntimed = {
        ...mockClub,
        active_session: {
          ...mockClub.active_session!,
          discussions: [
            { id: 'disc-1', session_id: 'session-1', title: 'Untimed Discussion', scheduled_at: localPartsToScheduledAt(dateStr), location: null },
          ],
        },
      }

      render(<DiscussionsTimeline {...defaultProps} selectedClub={clubWithUntimed} />)

      expect(screen.getByText('12:00 AM')).toBeInTheDocument()
    })
  })
})
