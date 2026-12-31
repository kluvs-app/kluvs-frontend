import { describe, it, expect, vi, afterEach } from 'vitest'
import userEvent from '@testing-library/user-event'
import { render, screen } from '../../utils/test-utils'
import ClampedText from '../../../components/ui/ClampedText'

const mockOverflow = (overflowing: boolean) => {
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(overflowing ? 240 : 120)
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(120)
}

describe('ClampedText', () => {
  afterEach(() => vi.restoreAllMocks())

  it('cuts long text at 6 lines with Read more', async () => {
    mockOverflow(true)
    const onExpand = vi.fn()
    render(<ClampedText text="A long bio." expanded={false} onExpand={onExpand} />)
    expect(screen.getByText('A long bio.')).toHaveClass('line-clamp-6')
    await userEvent.click(screen.getByRole('button', { name: 'Read more' }))
    expect(onExpand).toHaveBeenCalled()
  })

  it('has no Read more when the text fits', () => {
    mockOverflow(false)
    render(<ClampedText text="A short bio." expanded={false} onExpand={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Read more' })).not.toBeInTheDocument()
  })

  it('shows the whole text once expanded', () => {
    mockOverflow(true)
    render(<ClampedText text="A long bio." expanded onExpand={vi.fn()} />)
    expect(screen.getByText('A long bio.')).not.toHaveClass('line-clamp-6')
    expect(screen.queryByRole('button', { name: 'Read more' })).not.toBeInTheDocument()
  })
})
