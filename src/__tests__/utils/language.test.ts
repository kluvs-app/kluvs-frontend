import { describe, it, expect } from 'vitest'
import { displayLanguage } from '../../utils/language'

describe('displayLanguage', () => {
  it('converts a code to its English name', () => {
    expect(displayLanguage('en')).toBe('English')
    expect(displayLanguage('es')).toBe('Spanish')
  })

  it('returns undefined without a code', () => {
    expect(displayLanguage(undefined)).toBeUndefined()
    expect(displayLanguage(null)).toBeUndefined()
  })

  it('returns the raw code when it is not valid', () => {
    expect(displayLanguage('not a code')).toBe('not a code')
  })
})
