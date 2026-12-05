import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TogglePill from '../../../components/ui/TogglePill'

describe('TogglePill', () => {
  it('shows the off label when not pressed', () => {
    render(<TogglePill pressed={false} onChange={vi.fn()} offLabel="I’m ready" onLabel="Ready" />)
    const pill = screen.getByRole('button', { name: 'I’m ready' })
    expect(pill).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows the on label with a check when pressed', () => {
    render(<TogglePill pressed onChange={vi.fn()} offLabel="I’m ready" onLabel="Ready" />)
    const pill = screen.getByRole('button', { name: 'Ready' })
    expect(pill).toHaveAttribute('aria-pressed', 'true')
  })

  it('reports the next state on click', async () => {
    const onChange = vi.fn()
    render(<TogglePill pressed onChange={onChange} offLabel="I’m ready" onLabel="Ready" />)
    await userEvent.click(screen.getByRole('button'))
    expect(onChange).toHaveBeenCalledWith(false)
  })

  it('ignores clicks while disabled', async () => {
    const onChange = vi.fn()
    render(<TogglePill pressed={false} onChange={onChange} offLabel="I’m ready" onLabel="Ready" disabled />)
    await userEvent.click(screen.getByRole('button'))
    expect(onChange).not.toHaveBeenCalled()
  })
})
