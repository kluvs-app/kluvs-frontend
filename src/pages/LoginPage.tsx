import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { MIN_PASSWORD_LENGTH, PASSWORD_TOO_SHORT_MESSAGE } from '../constants/password'
import { readNextPath } from '../utils/nextPath'
import Button from '../components/ui/Button'
import Icon from '../components/ui/Icon'

const inputBase =
  't-body-m w-full h-12 px-4 bg-[var(--color-input-bg)] rounded-input text-[var(--color-text-primary)] placeholder-[var(--color-text-secondary)] focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed transition-colors'

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 px-3 py-[10px] bg-danger-subtle border border-danger-border-soft rounded-input">
      <Icon name="ic_error" size={14} className="mt-[1px] text-[var(--color-danger)]" />
      <p className="t-caption text-[var(--color-danger)]">{message}</p>
    </div>
  )
}

function ConfirmCard({ eyebrow, email, body }: { eyebrow: string; email: string; body: string }) {
  return (
    <div className="bg-[var(--color-bg-elevated)] border border-[var(--color-divider)] rounded-card py-5 px-[22px] text-center">
      <span className="t-eyebrow block text-[var(--color-text-secondary)] mb-[10px]">
        {eyebrow}
      </span>
      <p className="t-body-m text-[var(--color-text-primary)] break-all mb-[14px]">
        {email}
      </p>
      <p className="t-caption text-[var(--color-text-secondary)]">
        {body}
      </p>
    </div>
  )
}

export default function LoginPage() {
  const { loading, signInWithDiscord, signInWithGoogle, signInWithApple, signInWithEmail, signUpWithEmail, resetPasswordForEmail } = useAuth()
  const [signingIn, setSigningIn] = useState<'discord' | 'google' | 'apple' | 'email' | null>(null)
  const [emailMode, setEmailMode] = useState<'signin' | 'signup' | 'reset'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState<string | null>(null)
  const [confirmationSent, setConfirmationSent] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  // `/login?next=…` (from an invite): signing in comes back there instead of Me
  const [searchParams] = useSearchParams()
  const next = readNextPath(searchParams)

  const isBusy = signingIn !== null

  const handleDiscordSignIn = async () => {
    try {
      setSigningIn('discord')
      await signInWithDiscord(next)
    } catch (error) {
      console.error('Discord sign in failed:', error)
      setSigningIn(null)
    }
  }

  const handleGoogleSignIn = async () => {
    try {
      setSigningIn('google')
      await signInWithGoogle(next)
    } catch (error) {
      console.error('Google sign in failed:', error)
      setSigningIn(null)
    }
  }

  const handleAppleSignIn = async () => {
    try {
      setSigningIn('apple')
      await signInWithApple(next)
    } catch (error) {
      console.error('Apple sign in failed:', error)
      setSigningIn(null)
    }
  }

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setEmailError(null)
    try {
      setSigningIn('email')
      await resetPasswordForEmail(email)
      setResetSent(true)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send reset email'
      setEmailError(message)
    } finally {
      setSigningIn(null)
    }
  }

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setEmailError(null)
    if (emailMode !== 'signin' && password.length < MIN_PASSWORD_LENGTH) {
      setEmailError(PASSWORD_TOO_SHORT_MESSAGE)
      return
    }
    try {
      setSigningIn('email')
      if (emailMode === 'signin') {
        await signInWithEmail(email, password)
      } else {
        const { needsConfirmation } = await signUpWithEmail(email, password, next)
        if (needsConfirmation) {
          setConfirmationSent(true)
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Authentication failed'
      setEmailError(message)
    } finally {
      setSigningIn(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center">
        <div className="animate-spin rounded-full h-16 w-16 border-4 border-primary border-r-transparent" />
      </div>
    )
  }

  const isResetSent = emailMode === 'reset' && resetSent
  const isConfirmSent = emailMode !== 'reset' && confirmationSent
  const isForgotMode = emailMode === 'reset' && !resetSent
  const isSignUp = emailMode === 'signup' && !confirmationSent
  const isSignIn = emailMode === 'signin'

  let voicePhrase = 'Welcome back'
  if (isSignUp) voicePhrase = 'Welcome in'
  if (isForgotMode) voicePhrase = 'Forgot it?'
  if (isResetSent) voicePhrase = 'Check your inbox'
  if (isConfirmSent) voicePhrase = 'Let the reading begin'

  let subhead: string | null = 'Sign in to keep reading together.'
  if (isSignUp) subhead = 'Bring your books. Bring your people. Read together.'
  if (isForgotMode) subhead = "Drop your email and we'll send a link to set a new password."
  if (isResetSent || isConfirmSent) subhead = null

  const providerLabel = (name: string) => isSignUp ? `Sign up with ${name}` : `Continue with ${name}`

  return (
    <div className="min-h-screen bg-[var(--color-bg)] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">

        {/* Back link — forgot screen only */}
        {isForgotMode && (
          <Button type="button" onClick={() => { setEmailMode('signin'); setEmailError(null) }} variant="text" emphasized className="gap-1.5 mb-6">
            <Icon name="ic_back" size={12} />
            Sign in
          </Button>
        )}

        {/* Masthead */}
        <div className="text-center mb-9">
          <a href="https://kluvs.com" aria-label="Back to home">
            <img src="/ic-mark.svg" alt="" className="w-16 h-16 mx-auto mb-[22px] hover:opacity-80 transition-opacity" />
          </a>
          <h1 className="t-headline-l t-feature text-[var(--color-text-primary)] mb-3 [text-wrap:pretty]">
            {voicePhrase}
          </h1>
          {subhead && (
            <p className="t-body-m text-[var(--color-text-secondary)] max-w-[320px] mx-auto">
              {subhead}
            </p>
          )}
        </div>

        {/* Reset sent */}
        {isResetSent && (
          <>
            <ConfirmCard
              eyebrow="Reset link sent to"
              email={email}
              body="Open the link from your email to choose a new password. The link is good for one hour."
            />
            <div className="mt-5 text-center">
              <Button type="button" onClick={() => { setEmailMode('signin'); setResetSent(false); setEmail('') }} variant="text" emphasized>
                Back to sign in
              </Button>
            </div>
          </>
        )}

        {/* Confirmation sent */}
        {isConfirmSent && (
          <>
            <ConfirmCard
              eyebrow="Confirmation sent to"
              email={email}
              body="Open the link from your email to finish setting up your account."
            />
            <div className="mt-5 flex justify-center items-center gap-[14px]">
              <Button type="button" onClick={() => { setConfirmationSent(false); setEmail(''); setPassword('') }} variant="text" emphasized>
                Try a different email
              </Button>
              <span className="w-[3px] h-[3px] rounded-full bg-[var(--color-text-disabled)] flex-shrink-0 inline-block" aria-hidden="true" />
              <Button type="button" onClick={() => signUpWithEmail(email, password, next).catch(() => {})} variant="text">
                Resend
              </Button>
            </div>
          </>
        )}

        {/* Forgot password form — email only */}
        {isForgotMode && (
          <form onSubmit={handleResetSubmit} className="flex flex-col gap-[10px]">
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isBusy}
              className={`${inputBase} border ${emailError ? 'border-[var(--color-danger)]' : 'border-[var(--color-input-border)]'}`}
            />
            {emailError && <ErrorBanner message={emailError} />}
            <div className="mt-1">
              <Button type="submit" disabled={isBusy} variant="primary" className="w-full border border-primary disabled:bg-[var(--color-bg-elevated)] disabled:border-[var(--color-input-border)] disabled:text-[var(--color-text-secondary)]">
                {signingIn === 'email' ? 'Sending…' : 'Send reset link'}
              </Button>
            </div>
          </form>
        )}

        {/* Main sign-in / sign-up form */}
        {(isSignIn || isSignUp) && (
          <>
            {/* OAuth row */}
            <div className={`flex flex-col gap-[10px] transition-opacity ${isBusy ? 'opacity-50 pointer-events-none' : ''}`}>
              <Button type="button" onClick={handleDiscordSignIn} disabled={isBusy} variant="social" className="bg-discord hover:bg-discord-hover text-white">
                <Icon name="brand_discord" />
                <span>{providerLabel('Discord')}</span>
              </Button>
              <Button type="button" onClick={handleGoogleSignIn} disabled={isBusy} variant="social" className="bg-google-bg hover:bg-google-bg-hover border border-google-stroke text-google-text">
                <Icon name="brand_google" />
                <span>{providerLabel('Google')}</span>
              </Button>
              <Button type="button" onClick={handleAppleSignIn} disabled={isBusy} variant="social" className="bg-black hover:opacity-90 text-white">
                <Icon name="brand_apple" />
                <span>{providerLabel('Apple')}</span>
              </Button>
            </div>

            {/* "or with email" divider */}
            <div className="flex items-center gap-3 my-[18px]">
              <div className="flex-1 h-px bg-[var(--color-divider)]" />
              <span className="t-eyebrow text-[var(--color-text-secondary)]">
                or with email
              </span>
              <div className="flex-1 h-px bg-[var(--color-divider)]" />
            </div>

            {/* Email / password form */}
            <form onSubmit={handleEmailSubmit} className="flex flex-col gap-[10px]">
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={isBusy}
                className={`${inputBase} border ${emailError && emailMode === 'signup' ? 'border-[var(--color-danger)]' : 'border-[var(--color-input-border)]'}`}
              />
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isBusy}
                className={`${inputBase} border ${emailError && emailMode === 'signin' ? 'border-[var(--color-danger)]' : 'border-[var(--color-input-border)]'}`}
              />
              {emailError && <ErrorBanner message={emailError} />}
              <div className="mt-1">
                <Button type="submit" disabled={isBusy} variant="primary" className="w-full border border-primary disabled:bg-[var(--color-bg-elevated)] disabled:border-[var(--color-input-border)] disabled:text-[var(--color-text-secondary)]">
                  {signingIn === 'email'
                    ? (emailMode === 'signin' ? 'Signing in…' : 'Creating account…')
                    : (emailMode === 'signin' ? 'Sign in' : 'Create account')}
                </Button>
              </div>
            </form>

            {/* Linkbar */}
            <div className="flex justify-between items-center mt-[18px]">
              <Button type="button" onClick={() => { setEmailMode(emailMode === 'signin' ? 'signup' : 'signin'); setEmailError(null) }} disabled={isBusy} variant="text" emphasized>
                {emailMode === 'signin' ? 'Sign up' : 'Already have an account? Sign in'}
              </Button>
              {emailMode === 'signin' && (
                <Button type="button" onClick={() => { setEmailMode('reset'); setEmailError(null) }} disabled={isBusy} variant="text">
                  Forgot it?
                </Button>
              )}
            </div>
          </>
        )}

        {/* Footer */}
        <div className="mt-9 pt-[22px] border-t border-[var(--color-divider)] text-center">
          <p className="t-title-s t-feature text-[var(--color-text-meta)] mb-[14px]">
            Reading is done best together.
          </p>
          <div className="inline-flex items-center gap-3">
            <a
              href="https://kluvs.com/privacy"
              className="t-eyebrow text-[var(--color-text-secondary)] no-underline hover:opacity-80 transition-opacity"
            >
              Privacy
            </a>
            <span className="w-[3px] h-[3px] rounded-full bg-[var(--color-text-disabled)] flex-shrink-0 inline-block" aria-hidden="true" />
            <a
              href="https://kluvs.com/terms"
              className="t-eyebrow text-[var(--color-text-secondary)] no-underline hover:opacity-80 transition-opacity"
            >
              Terms
            </a>
          </div>
        </div>

      </div>
    </div>
  )
}
