/** Matches the minimum Supabase Auth enforces when a password is set; sign-in is never checked. */
export const MIN_PASSWORD_LENGTH = 8

export const PASSWORD_TOO_SHORT_MESSAGE = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`
