import { describe, it, expect } from 'vitest'
import type { BoardPost } from '../../types'
import {
  appendBoardPage,
  boardFeedChanges,
  firstName,
  formatBoardTime,
  knownBoardEntries,
  prependBoardEntry,
  withLeavingEntries,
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

  describe('boardFeedChanges', () => {
    const ids = (posts: BoardPost[]) => posts.map(p => p.id)

    it('reports entries added at the top, not pages appended at the end', () => {
      const before = [post('a'), post('b')]
      expect(boardFeedChanges(before, [post('new'), ...before, post('c')]).added).toEqual(['new'])
      expect(boardFeedChanges([], [post('new')]).added).toEqual(['new'])
    })

    it('reports nothing for an edit in place', () => {
      const before = [post('a'), post('b')]
      expect(boardFeedChanges(before, [{ ...post('a'), content: 'edited' }, post('b')])).toEqual({ added: [], removed: [] })
    })

    it('reports removed entries with the entry each followed', () => {
      const before = [post('a'), post('b'), post('c')]
      const { removed } = boardFeedChanges(before, [post('b')])
      expect(removed.map(r => [r.entry.id, r.afterId])).toEqual([['a', null], ['c', 'b']])
      expect(ids(withLeavingEntries([post('b')], removed))).toEqual(['a', 'b', 'c'])
    })
  })

  describe('withLeavingEntries', () => {
    it('puts a leaving entry back after the entry it followed, or at the top when that one is gone', () => {
      const leaving = [{ entry: post('x'), afterId: 'a' }, { entry: post('y'), afterId: 'gone' }]
      expect(withLeavingEntries([post('a'), post('b')], leaving).map(p => p.id)).toEqual(['y', 'a', 'x', 'b'])
    })
  })
})
