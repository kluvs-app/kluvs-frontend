// `/login?next=/join/<token>`: where to go once signed in. Only a path on this site counts,
// never another host (`//evil.com`, `/\evil.com`, `https://…`), so a crafted link can't use
// the Login page to send someone elsewhere.
export function readNextPath(params: URLSearchParams): string | null {
  const next = params.get('next')
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null
  return next
}

// The page to come back to after an OAuth or email-confirmation round trip: `next` on the
// app's own redirect URL, or the redirect URL itself.
export function authRedirectUrl(next?: string | null): string {
  const base = import.meta.env.VITE_OAUTH_REDIRECT_URL
  return next ? new URL(next, base).toString() : base
}
