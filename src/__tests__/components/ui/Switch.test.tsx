import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Switch from '../../../components/ui/Switch'

describe('Switch', () => {
  it('is a switch named by its label that reports its state', () => {
    render(<Switch checked={false} onChange={vi.fn()} label="Contains spoilers" />)
    const sw = screen.getByRole('switch', { name: 'Contains spoilers' })
    expect(sw).toHaveAttribute('aria-checked', 'false')
  })

  it('toggles from the track', async () => {
    const onChange = vi.fn()
    render(<Switch checked={false} onChange={onChange} label="Contains spoilers" />)
    await userEvent.click(screen.getByRole('switch'))
    expect(onChange).toHaveBeenCalledWith(true)
  })

  it('toggles from anywhere in the row, including the label', async () => {
    const onChange = vi.fn()
    render(<Switch checked onChange={onChange} label="Contains spoilers" supportingText="Hidden until revealed" />)
    await userEvent.click(screen.getByText('Contains spoilers'))
    expect(onChange).toHaveBeenCalledWith(false)
    expect(screen.getByText('Hidden until revealed')).toBeInTheDocument()
  })

  it('keeps its value and ignores clicks while disabled', async () => {
    const onChange = vi.fn()
    render(<Switch checked onChange={onChange} label="Contains spoilers" disabled />)
    const sw = screen.getByRole('switch')
    expect(sw).toBeDisabled()
    expect(sw).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(sw)
    expect(onChange).not.toHaveBeenCalled()
  })
})
