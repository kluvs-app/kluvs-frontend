import { describe, it, expect } from 'vitest'
import type { BoardPost } from '../../types'
import {
  appendBoardPage,
  firstName,
  formatBoardTime,
  knownBoardEntries,
  prependBoardEntry,
} from '../../utils/board'
import { mockBoardPost, mockReadyEntry } from './mocks'

const post = (id: string): BoardPost => ({ ...mockBoardPost, id })

describe('board utils', () => {
  describe('knownBoardEntries', () => {
    it('keeps posts and Ready entries and drops unknown kinds', () => {
      const unknown = { ...mockBoardPost, id: 'x', kind: 'progress' } as unknown as BoardPost
      expect(knownBoardEntries([mockBoardPost, unknown, mockReadyEntry]).map(p => p.id)).toEqual(['post-1', 'ready-1'])
    })
  })

  describe('appendBoardPage', () => {
    it('appends a page in order, skipping entries already in the feed', () => {
      expect(appendBoardPage([post('a'), post('b')], [post('b'), post('c')]).map(p => p.id)).toEqual(['a', 'b', 'c'])
    })
  })

  describe('prependBoardEntry', () => {
    it('puts the entry first and removes an earlier copy', () => {
      expect(prependBoardEntry([post('a'), post('b')], post('b')).map(p => p.id)).toEqual(['b', 'a'])
    })
  })

  describe('formatBoardTime', () => {
    const now = new Date(2026, 11, 1, 15, 0)
    it('says "Just now" under a minute', () => {
      expect(formatBoardTime(new Date(2026, 11, 1, 14, 59, 30).toISOString(), now)).toBe('Just now')
    })
    it('uses minutes, hours, Yesterday, then the date', () => {
      expect(formatBoardTime(new Date(2026, 11, 1, 14, 55).toISOString(), now)).toBe('5m')
      expect(formatBoardTime(new Date(2026, 11, 1, 12, 0).toISOString(), now)).toBe('3h')
      expect(formatBoardTime(new Date(2026, 10, 30, 12, 0).toISOString(), now)).toBe('Yesterday')
      expect(formatBoardTime(new Date(2026, 10, 4, 12, 0).toISOString(), now)).toBe('Nov 4')
      expect(formatBoardTime(new Date(2025, 11, 4, 12, 0).toISOString(), now)).toBe('Dec 4, 2025')
    })
  })

  describe('firstName', () => {
    it('returns the first word of the name', () => {
      expect(firstName('Jane Smith')).toBe('Jane')
      expect(firstName('Cher')).toBe('Cher')
    })
  })
})
