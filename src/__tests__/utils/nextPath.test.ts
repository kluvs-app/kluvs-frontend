import { describe, it, expect } from 'vitest'
import { authRedirectUrl, readNextPath } from '../../utils/nextPath'

const next = (value: string) => readNextPath(new URLSearchParams({ next: value }))

describe('readNextPath', () => {
  it('accepts a path on this site', () => {
    expect(next('/join/abc')).toBe('/join/abc')
  })

  it.each(['//evil.com', '/\\evil.com', 'https://evil.com', 'join/abc', ''])('rejects %j', value => {
    expect(next(value)).toBeNull()
  })

  it('is null without `next`', () => {
    expect(readNextPath(new URLSearchParams())).toBeNull()
  })
})

describe('authRedirectUrl', () => {
  it('is the app redirect URL without `next`', () => {
    expect(authRedirectUrl(null)).toBe(import.meta.env.VITE_OAUTH_REDIRECT_URL)
  })

  it('puts `next` on the app redirect URL', () => {
    expect(authRedirectUrl('/join/abc')).toBe(new URL('/join/abc', import.meta.env.VITE_OAUTH_REDIRECT_URL).toString())
  })
})
