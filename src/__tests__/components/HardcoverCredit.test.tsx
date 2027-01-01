import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import HardcoverCredit from '../../components/HardcoverCredit'

const URL = 'https://hardcover.app/id/book/100'
const button = () => screen.getByRole('button', { name: /book data source/i })
const link = () => screen.queryByRole('link', { name: 'Hardcover' })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('HardcoverCredit', () => {
  it('shows only the icon at first', () => {
    render(<HardcoverCredit url={URL} />)
    expect(button()).toHaveAttribute('aria-expanded', 'false')
    expect(link()).not.toBeInTheDocument()
  })

  it('shows the credit and its link on click, and keeps it open on a second click', async () => {
    render(<HardcoverCredit url={URL} />)
    await userEvent.click(button())
    expect(screen.getByText(/book data from/i)).toBeInTheDocument()
    expect(link()).toHaveAttribute('href', URL)
    expect(link()).toHaveAttribute('target', '_blank')

    await userEvent.click(button())
    expect(link()).toBeInTheDocument()
  })

  it('shows the credit while the mouse is over it', async () => {
    render(<HardcoverCredit url={URL} />)
    await userEvent.hover(button())
    expect(link()).toBeInTheDocument()
    await userEvent.unhover(button())
    expect(link()).not.toBeInTheDocument()
  })

  it('closes with Escape and on a click outside', async () => {
    render(<><HardcoverCredit url={URL} /><p>Outside</p></>)
    await userEvent.click(button())
    await userEvent.keyboard('{Escape}')
    expect(link()).not.toBeInTheDocument()

    fireEvent.click(button())
    expect(link()).toBeInTheDocument()
    fireEvent.mouseDown(screen.getByText('Outside'))
    expect(link()).not.toBeInTheDocument()
  })

  it('works from the keyboard, and closes when the focus moves on', async () => {
    render(<><HardcoverCredit url={URL} /><button>Next</button></>)
    await userEvent.tab()
    await userEvent.keyboard('{Enter}')
    await userEvent.tab()
    expect(link()).toHaveFocus()
    await userEvent.tab()
    expect(link()).not.toBeInTheDocument()
  })

  it('opens to the left when there is no room to the right', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: window.innerWidth - 40 } as DOMRect)
    render(<HardcoverCredit url={URL} />)
    fireEvent.click(button())
    expect(screen.getByText(/book data from/i).parentElement).toHaveClass('right-0')
  })
})
