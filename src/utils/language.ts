/** Convert a language code to a human-readable name ("en" → "English"). */
export function displayLanguage(code?: string | null): string | undefined {
  if (!code) return undefined
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code)
  } catch {
    return code
  }
}
