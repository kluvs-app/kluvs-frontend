import { describe, it, expect } from 'vitest'
import { fireEvent, render, screen } from '../../utils/test-utils'
import CoverSlot from '../../../components/ui/CoverSlot'

describe('CoverSlot', () => {
  describe('Image rendering', () => {
    it('renders image when imageUrl is provided', () => {
      render(
        <CoverSlot
          imageUrl="https://example.com/cover.jpg"
          width={128}
          height={192}
          alt="Book cover"
        />
      )
      const img = screen.getByAltText('Book cover')
      expect(img).toBeInTheDocument()
      expect(img).toHaveAttribute('src', 'https://example.com/cover.jpg')
    })

    it('renders image with object-cover class', () => {
      render(
        <CoverSlot
          imageUrl="https://example.com/cover.jpg"
          width={128}
          height={192}
          alt="Book cover"
        />
      )
      const img = screen.getByAltText('Book cover')
      expect(img).toHaveClass('object-cover')
    })
  })

  describe('No-cover board', () => {
    const slot = (container: HTMLElement) => container.firstChild as HTMLElement

    it('shows without an image, with no label', () => {
      const { container } = render(<CoverSlot />)
      expect(slot(container)).toHaveClass('kluvs-no-cover')
      expect(slot(container)).toBeEmptyDOMElement()
    })

    it('shows while the image loads, then goes away', () => {
      const { container } = render(<CoverSlot imageUrl="https://example.com/cover.jpg" />)
      expect(slot(container)).toHaveClass('kluvs-no-cover')
      expect(screen.getByAltText('Book cover')).toHaveClass('opacity-0')

      fireEvent.load(screen.getByAltText('Book cover'))
      expect(slot(container)).not.toHaveClass('kluvs-no-cover')
      expect(screen.getByAltText('Book cover')).not.toHaveClass('opacity-0')
    })

    it('comes back while another image loads', () => {
      const { container, rerender } = render(<CoverSlot imageUrl="https://example.com/a.jpg" />)
      fireEvent.load(screen.getByAltText('Book cover'))
      rerender(<CoverSlot imageUrl="https://example.com/b.jpg" />)
      expect(slot(container)).toHaveClass('kluvs-no-cover')
    })

    it('replaces a broken image, and a new URL gets its own try', () => {
      const { container, rerender } = render(<CoverSlot imageUrl="https://example.com/broken.gif" />)
      fireEvent.error(screen.getByAltText('Book cover'))
      expect(screen.queryByAltText('Book cover')).not.toBeInTheDocument()
      expect(slot(container)).toHaveClass('kluvs-no-cover')

      rerender(<CoverSlot imageUrl="https://example.com/cover.jpg" />)
      expect(screen.getByAltText('Book cover')).toHaveAttribute('src', 'https://example.com/cover.jpg')
    })
  })

  describe('Dimensions', () => {
    it('sets width and height via style prop', () => {
      const { container } = render(
        <CoverSlot width={128} height={192} alt="Book cover" />
      )
      const slot = container.firstChild as HTMLElement
      expect(slot.style.width).toBeTruthy()
      expect(slot.style.height).toBeTruthy()
    })

    it('supports small size dimensions', () => {
      const { container } = render(
        <CoverSlot width={56} height={84} alt="Small cover" />
      )
      const slot = container.firstChild as HTMLElement
      expect(slot).toBeInTheDocument()
    })

    it('supports large size dimensions', () => {
      const { container } = render(
        <CoverSlot width={128} height={192} alt="Large cover" />
      )
      const slot = container.firstChild as HTMLElement
      expect(slot).toBeInTheDocument()
    })
  })

  describe('Alt text', () => {
    it('uses provided alt text for image', () => {
      render(
        <CoverSlot
          imageUrl="https://example.com/cover.jpg"
          width={128}
          height={192}
          alt="The Great Gatsby"
        />
      )
      const img = screen.getByAltText('The Great Gatsby')
      expect(img).toBeInTheDocument()
    })
  })

  describe('Component behavior', () => {
    it('handles missing imageUrl gracefully', () => {
      const { container } = render(
        <CoverSlot width={128} height={192} alt="No image" />
      )
      expect(container.firstChild).toBeInTheDocument()
    })

    it('renders with all props provided', () => {
      render(
        <CoverSlot
          imageUrl="https://example.com/book.jpg"
          width={100}
          height={150}
          alt="Test book"
        />
      )
      const img = screen.getByAltText('Test book')
      expect(img).toBeInTheDocument()
      expect(img).toHaveAttribute('src', 'https://example.com/book.jpg')
    })
  })
})
