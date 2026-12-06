import type { ReactNode } from 'react'

// Page-level "nothing here" / "couldn't load this" state — design-system/docs/states.md
// § Empty State and docs/illustrations.md. The illustration sits on top (size
// component.illustration.size.web, gap component.illustration.gap), with heading, body and
// the optional action centered below it. Leave `illustration` out for the text-only variant
// (book search no-results). Illustrations are drawn straight on the page background, never on
// a card, and are the same PNG on light and dark. `compact` drops the page-level vertical padding
// (component.empty-state.layout) for a state that fills one section of a page with other content.
// `inline` draws the illustration at component.illustration.inline-size.web (192) for a state
// shown inside one section with other content above it (an empty Board under its composer).
interface EmptyStateProps {
  heading: string
  body?: ReactNode
  illustration?:
    | 'book-search'
    | 'connection-error'
    | 'empty-board'
    | 'empty-clubs'
    | 'empty-discussions'
    | 'empty-members'
    | 'empty-shelf'
    | 'empty-tracking'
    | 'error'
    | 'invite-invalid'
    | 'no-session'
  action?: ReactNode
  compact?: boolean
  inline?: boolean
  className?: string
}

export default function EmptyState({
  heading, body, illustration, action, compact = false, inline = false, className = '',
}: EmptyStateProps) {
  const padding = compact ? 'py-6' : 'py-16 lg:py-24'
  return (
    <div className={`flex flex-col items-center justify-center text-center ${padding} ${className}`}>
      {illustration && (
        <img
          src={`/illustrations/${illustration}.png`}
          alt=""
          width={inline ? 192 : 280}
          height={inline ? 192 : 280}
          className={`${inline ? 'w-[192px] h-[192px]' : 'w-[280px] h-[280px]'} mb-2`}
        />
      )}
      <h2 className="t-headline-s t-feature text-[var(--color-text-secondary)] lg:t-headline-m">
        {heading}
      </h2>
      {body && (
        <p className="t-body-m text-[var(--color-text-meta)] max-w-[340px] mx-auto mt-[10px]">
          {body}
        </p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
