import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import DiscardPostModal from '../../../components/modals/DiscardPostModal'

describe('DiscardPostModal', () => {
  it('renders nothing when closed', () => {
    render(<DiscardPostModal isOpen={false} onClose={vi.fn()} onPostDiscarded={vi.fn()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps writing on the text button', async () => {
    const onClose = vi.fn()
    const onPostDiscarded = vi.fn()
    render(<DiscardPostModal isOpen onClose={onClose} onPostDiscarded={onPostDiscarded} />)
    expect(screen.getByRole('dialog', { name: 'Discard this post?' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Keep Writing' }))
    expect(onClose).toHaveBeenCalled()
    expect(onPostDiscarded).not.toHaveBeenCalled()
  })

  it('closes and then discards on Discard', async () => {
    const calls: string[] = []
    render(
      <DiscardPostModal
        isOpen
        onClose={() => calls.push('close')}
        onPostDiscarded={() => calls.push('discard')}
      />
    )
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(calls).toEqual(['close', 'discard'])
  })
})
