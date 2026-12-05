import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TabStrip from '../../../components/ui/TabStrip'

const TABS = [
  { id: 'board', label: 'Board' },
  { id: 'notes', label: 'My Notes' },
]

describe('TabStrip', () => {
  it('renders a tablist with the active tab selected', () => {
    render(<TabStrip tabs={TABS} activeId="board" onChange={vi.fn()} idPrefix="d" label="Discussion" />)
    expect(screen.getByRole('tablist', { name: 'Discussion' })).toBeInTheDocument()
    const board = screen.getByRole('tab', { name: 'Board' })
    expect(board).toHaveAttribute('aria-selected', 'true')
    expect(board).toHaveAttribute('aria-controls', 'd-panel-board')
    expect(screen.getByRole('tab', { name: 'My Notes' })).toHaveAttribute('aria-selected', 'false')
  })

  it('selects a tab on click', async () => {
    const onChange = vi.fn()
    render(<TabStrip tabs={TABS} activeId="board" onChange={onChange} idPrefix="d" label="Discussion" />)
    await userEvent.click(screen.getByRole('tab', { name: 'My Notes' }))
    expect(onChange).toHaveBeenCalledWith('notes')
  })

  it('moves between tabs with the arrow keys, wrapping around', () => {
    const onChange = vi.fn()
    render(<TabStrip tabs={TABS} activeId="board" onChange={onChange} idPrefix="d" label="Discussion" />)
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Board' }), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenLastCalledWith('notes')
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Board' }), { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenLastCalledWith('notes')
    fireEvent.keyDown(screen.getByRole('tab', { name: 'Board' }), { key: 'Enter' })
    expect(onChange).toHaveBeenCalledTimes(2)
  })
})
