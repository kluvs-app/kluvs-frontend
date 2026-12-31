import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import KluvsReadCorner from '../../components/KluvsReadCorner'

describe('KluvsReadCorner', () => {
  it('exposes the label to assistive tech and as a tooltip', () => {
    render(<KluvsReadCorner label="Read with Kluvs" />)
    const corner = screen.getByRole('img', { name: 'Read with Kluvs' })
    expect(corner.querySelector('title')).toHaveTextContent('Read with Kluvs')
  })
})
