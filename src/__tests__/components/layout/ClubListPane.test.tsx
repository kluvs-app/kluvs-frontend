import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import ClubListPane from '../../../components/layout/ClubListPane'
import { mockAdminMember, mockClub, mockClub2 } from '../../utils/mocks'

vi.mock('../../../supabase', () => {
  const mockClient = { functions: { invoke: vi.fn() } }
  return {
    supabase: mockClient,
    invokeFunction: (...args: any[]) => mockClient.functions.invoke(...args),
  }
})

const mockUseAuth = vi.fn()
vi.mock('../../../contexts/AuthContext', () => ({ useAuth: () => mockUseAuth() }))

const mockNavigate = vi.fn()
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return { ...actual, useNavigate: () => mockNavigate }
})

vi.mock('../../../components/modals/AddClubModal', () => ({
  default: ({ isOpen }: any) => isOpen ? <div role="dialog" data-testid="add-club-modal" /> : null,
}))

let invoke: ReturnType<typeof vi.fn>
beforeEach(async () => {
  const mod = await import('../../../supabase')
  invoke = (mod.supabase as any).functions.invoke
  invoke.mockResolvedValue({ data: { ...mockClub2, id: 'club-2' }, error: null })
  mockUseAuth.mockReturnValue({ member: mockAdminMember, refreshMemberData: vi.fn() })
})

const renderPane = () => render(
  <MemoryRouter>
    <ClubListPane activeClub={mockClub} onError={vi.fn()} />
  </MemoryRouter>
)

describe('ClubListPane', () => {
  it('lists the member\'s clubs with the active one selected', () => {
    renderPane()

    expect(screen.getByText('YOUR CLUBS')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /book lovers club/i })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('button', { name: /sci-fi readers/i })).not.toHaveAttribute('aria-current')
  })

  it('prefetches only the clubs the page did not load', async () => {
    renderPane()

    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1))
    expect(invoke).toHaveBeenCalledWith('club?id=club-2', { method: 'GET' })
  })

  it('opens a club and the add-club modal', async () => {
    const user = userEvent.setup()
    renderPane()

    await user.click(screen.getByRole('button', { name: /sci-fi readers/i }))
    expect(mockNavigate).toHaveBeenCalledWith('/clubs/club-2', { replace: true })

    await user.click(screen.getByRole('button', { name: /add club/i }))
    expect(screen.getByTestId('add-club-modal')).toBeInTheDocument()
  })
})
