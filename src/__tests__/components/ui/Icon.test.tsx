import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import Icon from '../../../components/ui/Icon'

describe('Icon', () => {
  it('is decorative without a label', () => {
    const { container } = render(<Icon name="ic_add" />)
    const icon = container.querySelector('[data-icon="ic_add"]')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('exposes its label as an image name', () => {
    render(<Icon name="ic_ready" label="Ready" />)
    expect(screen.getByRole('img', { name: 'Ready' })).toHaveAttribute('data-icon', 'ic_ready')
  })

  it('sizes to the size prop, 20 by default', () => {
    const { container } = render(<><Icon name="ic_add" /><Icon name="ic_close" size={14} /></>)
    expect(container.querySelector('[data-icon="ic_add"]')).toHaveStyle({ width: '20px', height: '20px' })
    expect(container.querySelector('[data-icon="ic_close"]')).toHaveStyle({ width: '14px', height: '14px' })
  })

  it('mirrors directional icons in right-to-left layouts only', () => {
    const { container } = render(<><Icon name="ic_back" /><Icon name="ic_chevron_down" /></>)
    expect(container.querySelector('[data-icon="ic_back"]')).toHaveClass('rtl:-scale-x-100')
    expect(container.querySelector('[data-icon="ic_chevron_down"]')).not.toHaveClass('rtl:-scale-x-100')
  })

  it('draws the Google mark untinted, as an image', () => {
    const { container } = render(<Icon name="brand_google" />)
    expect(container.querySelector('img')).toHaveAttribute('src', '/brands/brand_google.svg')
  })
})
