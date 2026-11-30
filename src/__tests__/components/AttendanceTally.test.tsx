import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import AttendanceTally from '../../components/AttendanceTally'
import { makePeople } from '../utils/mocks'

const people = [...makePeople('yes', 5, 1), ...makePeople('maybe', 2, 10)]

describe('AttendanceTally', () => {
  it('counts upcoming answers, leaving zero counts out', () => {
    render(<AttendanceTally people={people} isPast={false} />)

    expect(screen.getByText('5 going')).toBeInTheDocument()
    expect(screen.getByText(/2 maybe/)).toBeInTheDocument()
    expect(screen.queryByText(/not going/)).not.toBeInTheDocument()
  })

  it('reports what people said once past', () => {
    render(<AttendanceTally people={[...people, ...makePeople('no', 1, 20)]} isPast />)

    expect(screen.getByText('5 said yes')).toBeInTheDocument()
    expect(screen.getByText(/1 said no/)).toBeInTheDocument()
  })
})
