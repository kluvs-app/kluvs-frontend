import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import EditClubModal from '../../../components/modals/EditClubModal'
import { mockAdminMember, mockRegularMember, mockClub } from '../../utils/mocks'

vi.mock('../../../contexts/AuthContext', () => ({
  useAuth: vi.fn(),
}))

vi.mock('../../../supabase', () => {
  const mockClient = { functions: { invoke: vi.fn() } }
  return {
    supabase: mockClient,
    invokeFunction: (...args: any[]) => mockClient.functions.invoke(...args),
  }
})

const mockGuilds = [
  {
    id: 'server-1',
    name: "Blingers' Books",
    channels: [
      { id: 'book-club', name: 'book-club' },
      { id: 'ch-2', name: 'general' },
    ],
  },
]

describe('EditClubModal', () => {
  let mockSupabase: any
  let mockUseAuth: any

  const mockOnClose = vi.fn()
  const mockOnClubUpdated = vi.fn()
  const mockOnDeleteClub = vi.fn()
  const mockOnError = vi.fn()

  const defaultProps = {
    isOpen: true,
    onClose: mockOnClose,
    club: mockClub,
    onClubUpdated: mockOnClubUpdated,
    onDeleteClub: mockOnDeleteClub,
    onError: mockOnError,
  }

  beforeEach(async () => {
    const supabaseModule = await import('../../../supabase')
    mockSupabase = supabaseModule.supabase as any
    const authModule = await import('../../../contexts/AuthContext')
    mockUseAuth = authModule.useAuth as ReturnType<typeof vi.fn>

    vi.clearAllMocks()

    // Default: admin member with Discord, guilds load successfully
    mockUseAuth.mockReturnValue({ member: mockAdminMember })
    mockSupabase.functions.invoke.mockResolvedValue({ data: mockGuilds, error: null })
  })

  // ─── Rendering ───────────────────────────────────────────────────────────────

  describe('Rendering', () => {
    it('renders when isOpen is true', async () => {
      render(<EditClubModal {...defaultProps} />)
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(screen.getByText('Edit Club')).toBeInTheDocument()
    })

    it('does not render when isOpen is false', () => {
      render(<EditClubModal {...defaultProps} isOpen={false} />)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('has correct dialog aria attributes', () => {
      render(<EditClubModal {...defaultProps} />)
      const dialog = screen.getByRole('dialog')
      expect(dialog).toHaveAttribute('aria-modal', 'true')
      expect(dialog).toHaveAttribute('aria-labelledby', 'modal-title-edit-club')
    })
  })

  // ─── Pre-population ───────────────────────────────────────────────────────────

  describe('Form pre-population', () => {
    it('pre-populates the club name', () => {
      render(<EditClubModal {...defaultProps} />)
      expect(screen.getByPlaceholderText('e.g., Fantasy Book Club')).toHaveValue(mockClub.name)
    })

    it('pre-populates the founded date', () => {
      render(<EditClubModal {...defaultProps} />)
      const dateInput = screen.getByDisplayValue(mockClub.founded_date!)
      expect(dateInput).toBeInTheDocument()
    })

    it('shows the founded date helper note', () => {
      render(<EditClubModal {...defaultProps} />)
      expect(screen.getByText(/automatically set when your club was created/)).toBeInTheDocument()
    })

    it('shows the Discord section for members with discord_id', async () => {
      render(<EditClubModal {...defaultProps} />)
      await waitFor(() => {
        expect(screen.getByText('Discord')).toBeInTheDocument()
      })
    })

    it('hides the Discord section for members without discord_id', () => {
      mockUseAuth.mockReturnValue({ member: mockRegularMember })
      render(<EditClubModal {...defaultProps} />)
      expect(screen.queryByText('Discord')).not.toBeInTheDocument()
    })

    it('pre-selects the channel matching the club discord_channel', async () => {
      render(<EditClubModal {...defaultProps} />)
      await waitFor(() => {
        const channelSelect = screen.getByLabelText(/Channel/i)
        expect(channelSelect).toHaveValue(mockClub.discord_channel)
      })
    })
  })

  // ─── Close behaviour ──────────────────────────────────────────────────────────

  describe('Close behaviour', () => {
    it('calls onClose when ✕ button is clicked', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)
      await user.click(screen.getByLabelText('Close'))
      expect(mockOnClose).toHaveBeenCalledTimes(1)
    })

    it('calls onClose when Cancel is clicked', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(mockOnClose).toHaveBeenCalledTimes(1)
    })

    it('calls onClose on Escape key', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)
      await user.keyboard('{Escape}')
      expect(mockOnClose).toHaveBeenCalledTimes(1)
    })
  })

  // ─── Name validation ──────────────────────────────────────────────────────────

  describe('Name validation', () => {
    it('disables Save when name is cleared', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)
      const nameInput = screen.getByPlaceholderText('e.g., Fantasy Book Club')
      await user.clear(nameInput)
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    })

    it('enables Save when name is non-empty', async () => {
      render(<EditClubModal {...defaultProps} />)
      // mockClub.name is pre-populated so Save should be enabled immediately
      await waitFor(() => {
        expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled()
      })
    })
  })

  // ─── Discord warning ──────────────────────────────────────────────────────────

  describe('Discord change warnings', () => {
    it('shows no warning when connecting a channel for the first time', async () => {
      const user = userEvent.setup()
      const clubNoChannel = { ...mockClub, discord_channel: '' }
      render(<EditClubModal {...defaultProps} club={clubNoChannel} />)

      await waitFor(() => screen.getByLabelText(/Channel/i))
      await user.selectOptions(screen.getByLabelText(/Channel/i), 'ch-2')

      expect(screen.queryByText(/I understand/)).not.toBeInTheDocument()
    })

    it('shows rerouting warning when changing to a different channel', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)

      await waitFor(() => screen.getByLabelText(/Channel/i))
      await user.selectOptions(screen.getByLabelText(/Channel/i), 'ch-2')

      expect(screen.getByText(/moving this club to a different Discord channel/)).toBeInTheDocument()
      expect(screen.getByLabelText('I understand')).toBeInTheDocument()
    })

    it('shows disconnect warning when clearing the channel', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)

      await waitFor(() => screen.getByLabelText(/Channel/i))
      await user.selectOptions(screen.getByLabelText(/Channel/i), '')

      expect(screen.getByText(/disconnecting this club from Discord/)).toBeInTheDocument()
      expect(screen.getByLabelText('I understand')).toBeInTheDocument()
    })

    it('disables Save when Discord changed but acknowledgment not checked', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)

      await waitFor(() => screen.getByLabelText(/Channel/i))
      await user.selectOptions(screen.getByLabelText(/Channel/i), 'ch-2')

      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    })

    it('enables Save after checking the acknowledgment checkbox', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)

      await waitFor(() => screen.getByLabelText(/Channel/i))
      await user.selectOptions(screen.getByLabelText(/Channel/i), 'ch-2')
      await user.click(screen.getByLabelText('I understand'))

      expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled()
    })

    it('clears the warning when the channel is reverted to the original', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)

      await waitFor(() => screen.getByLabelText(/Channel/i))
      await user.selectOptions(screen.getByLabelText(/Channel/i), 'ch-2')
      expect(screen.getByText(/I understand/)).toBeInTheDocument()

      await user.selectOptions(screen.getByLabelText(/Channel/i), mockClub.discord_channel!)
      expect(screen.queryByText(/I understand/)).not.toBeInTheDocument()
    })
  })

  // ─── Discord link in the request ──────────────────────────────────────────────

  describe('Discord link in the request', () => {
    const otherGuild = { id: 'server-2', name: 'Another Server', channels: [{ id: 'ch-3', name: 'reading' }] }
    const thirdGuild = { id: 'server-3', name: 'Third Server', channels: [] }
    const clubNoChannel = { ...mockClub, discord_channel: null }
    const unlinkedClub = { ...mockClub, server_id: null, discord_channel: null }

    const respondWithGuilds = (response: unknown) =>
      mockSupabase.functions.invoke.mockImplementation((path: string) =>
        path.startsWith('discord-guilds') ? response : Promise.resolve({ data: {}, error: null }))
    const guildsLoaded = (...guilds: unknown[]) => respondWithGuilds(Promise.resolve({ data: guilds, error: null }))

    const save = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      await waitFor(() => expect(mockOnClubUpdated).toHaveBeenCalled())
      return mockSupabase.functions.invoke.mock.calls.find(([path]: [string]) => path === 'club')[1].body
    }
    const renameAndSave = async () => {
      const nameInput = screen.getByPlaceholderText('e.g., Fantasy Book Club')
      await userEvent.clear(nameInput)
      await userEvent.type(nameInput, 'Renamed')
      return save()
    }
    const renamed = { id: mockClub.id, name: 'Renamed', founded_date: mockClub.founded_date }

    it('leaves the link out of a rename when the servers fail to load', async () => {
      respondWithGuilds(Promise.resolve({ data: null, error: new Error('upstream_error') }))
      render(<EditClubModal {...defaultProps} />)
      expect(await screen.findByText("Couldn't load your Discord servers.")).toBeInTheDocument()
      expect(await renameAndSave()).toEqual(renamed)
    })

    it('leaves the link out of a rename while the servers are loading', async () => {
      respondWithGuilds(new Promise(() => {}))
      render(<EditClubModal {...defaultProps} />)
      expect(screen.getByText('Loading servers…')).toBeInTheDocument()
      expect(await renameAndSave()).toEqual(renamed)
    })

    it('leaves the link out of a rename by a member without Discord', async () => {
      mockUseAuth.mockReturnValue({ member: mockRegularMember })
      render(<EditClubModal {...defaultProps} />)
      expect(await renameAndSave()).toEqual(renamed)
    })

    it('leaves the link out of a rename when the club has a server but no channel', async () => {
      guildsLoaded(...mockGuilds, otherGuild)
      render(<EditClubModal {...defaultProps} club={clubNoChannel} />)
      expect(await screen.findByLabelText('Server')).toHaveValue('server-1')
      expect(await renameAndSave()).toEqual(renamed)
    })

    it.each([
      ['one server', [otherGuild]],
      ['several servers', [otherGuild, thirdGuild]],
    ])("shows the current server and leaves the link out of a rename when it isn't among %s", async (_, guilds) => {
      guildsLoaded(...guilds)
      render(<EditClubModal {...defaultProps} />)
      expect(await screen.findByLabelText('Server')).toHaveDisplayValue('Current server (not in your list)')
      expect(screen.queryByLabelText(/Channel/)).not.toBeInTheDocument()
      expect(await renameAndSave()).toEqual(renamed)
    })

    it('does not link an unlinked club to the only server by itself', async () => {
      guildsLoaded(otherGuild)
      render(<EditClubModal {...defaultProps} club={unlinkedClub} />)
      expect(await screen.findByLabelText('Server')).toHaveDisplayValue('No server')
      expect(await renameAndSave()).toEqual(renamed)
    })

    it('links an unlinked club to the chosen server and channel', async () => {
      guildsLoaded(otherGuild)
      render(<EditClubModal {...defaultProps} club={unlinkedClub} />)
      await userEvent.selectOptions(await screen.findByLabelText('Server'), 'server-2')
      await userEvent.selectOptions(screen.getByLabelText(/Channel/), 'ch-3')
      expect(screen.queryByLabelText('I understand')).not.toBeInTheDocument()
      expect(await save()).toMatchObject({ server_id: 'server-2', discord_channel: 'ch-3' })
    })

    it('sends the server along with a changed channel', async () => {
      render(<EditClubModal {...defaultProps} />)
      await userEvent.selectOptions(await screen.findByLabelText(/Channel/), 'ch-2')
      await userEvent.click(screen.getByLabelText('I understand'))
      expect(await save()).toMatchObject({ server_id: 'server-1', discord_channel: 'ch-2' })
    })

    it('warns before removing the server of a club without a channel', async () => {
      guildsLoaded(...mockGuilds, otherGuild)
      render(<EditClubModal {...defaultProps} club={clubNoChannel} />)
      await userEvent.selectOptions(await screen.findByLabelText('Server'), '')
      expect(screen.getByText(/disconnecting this club from Discord/)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
      await userEvent.click(screen.getByLabelText('I understand'))
      expect(await save()).toMatchObject({ server_id: null, discord_channel: null })
    })

    it('warns before moving a club without a channel to another server', async () => {
      guildsLoaded(...mockGuilds, otherGuild)
      render(<EditClubModal {...defaultProps} club={clubNoChannel} />)
      await userEvent.selectOptions(await screen.findByLabelText('Server'), 'server-2')
      expect(screen.getByText(/moving this club to a different Discord server/)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    })

    it('restores the channel when the original server is picked again', async () => {
      guildsLoaded(...mockGuilds, otherGuild)
      render(<EditClubModal {...defaultProps} />)
      await userEvent.selectOptions(await screen.findByLabelText('Server'), 'server-2')
      await userEvent.selectOptions(screen.getByLabelText('Server'), 'server-1')
      expect(screen.getByLabelText(/Channel/)).toHaveValue('book-club')
      expect(screen.queryByLabelText('I understand')).not.toBeInTheDocument()
      expect(await renameAndSave()).toEqual(renamed)
    })

    it('keeps the channel when relinking a club that lost only its server', async () => {
      guildsLoaded(...mockGuilds)
      render(<EditClubModal {...defaultProps} club={{ ...mockClub, server_id: null }} />)
      await userEvent.selectOptions(await screen.findByLabelText('Server'), 'server-1')
      expect(await save()).toMatchObject({ server_id: 'server-1', discord_channel: 'book-club' })
    })
  })

  // ─── Delete club ──────────────────────────────────────────────────────────────

  describe('Delete club', () => {
    it('renders the Delete club button', () => {
      render(<EditClubModal {...defaultProps} />)
      expect(screen.getByRole('button', { name: 'Delete club' })).toBeInTheDocument()
    })

    it('calls onDeleteClub when Delete club is clicked', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)
      await user.click(screen.getByRole('button', { name: 'Delete club' }))
      expect(mockOnDeleteClub).toHaveBeenCalledTimes(1)
    })
  })

  // ─── Submission ───────────────────────────────────────────────────────────────

  describe('Submission', () => {
    it('calls PUT /club with updated fields on save', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)

      await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled())

      const nameInput = screen.getByPlaceholderText('e.g., Fantasy Book Club')
      await user.clear(nameInput)
      await user.type(nameInput, 'Updated Club Name')

      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => {
        expect(mockSupabase.functions.invoke).toHaveBeenCalledWith(
          expect.stringContaining('club'),
          expect.objectContaining({
            method: 'PUT',
            body: expect.objectContaining({ name: 'Updated Club Name' }),
          })
        )
      })
    })

    it('calls onClubUpdated and onClose on successful save', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)

      await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled())
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => {
        expect(mockOnClubUpdated).toHaveBeenCalledTimes(1)
        expect(mockOnClose).toHaveBeenCalledTimes(1)
      })
    })

    it('calls onError and stays open on failed save', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)

      // Wait for guilds fetch to complete, then override for the PUT call
      await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled())
      mockSupabase.functions.invoke.mockResolvedValueOnce({ data: null, error: new Error('Server error') })

      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith('Server error')
        expect(mockOnClubUpdated).not.toHaveBeenCalled()
      })
    })

    it('shows spinner and disables Save while loading', async () => {
      const user = userEvent.setup()
      render(<EditClubModal {...defaultProps} />)

      // Wait for guilds fetch to complete, then override for the PUT call
      await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled())
      mockSupabase.functions.invoke.mockImplementationOnce(() => new Promise(() => {}))

      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => {
        expect(screen.getByText('Saving…')).toBeInTheDocument()
      })
    })
  })
})
