import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SpoilerCover from '../../components/SpoilerCover'

describe('SpoilerCover', () => {
  it('covers the body until revealed', async () => {
    const onReveal = vi.fn()
    render(<SpoilerCover revealed={false} onReveal={onReveal} onHide={vi.fn()}><p>The butler did it</p></SpoilerCover>)
    expect(screen.queryByText('The butler did it')).not.toBeInTheDocument()
    expect(screen.getByText('Contains spoilers')).toBeInTheDocument()
    expect(screen.getByText('Click to reveal')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /contains spoilers/i }))
    expect(onReveal).toHaveBeenCalled()
  })

  it('shows the body under a Spoilers label with Hide once revealed', async () => {
    const onHide = vi.fn()
    render(<SpoilerCover revealed onReveal={vi.fn()} onHide={onHide}><p>The butler did it</p></SpoilerCover>)
    expect(screen.getByText('The butler did it')).toBeInTheDocument()
    expect(screen.getByText('Spoilers')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Hide' }))
    expect(onHide).toHaveBeenCalled()
  })
})
