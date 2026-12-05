import type { ReactNode } from 'react'
import Icon from './ui/Icon'

// Spoiler cover — design-system/docs/posts.md § 2 (component.spoiler-cover.*).
// Hidden: a solid card block with a dashed divider border in place of the body; the whole
// block reveals it. Revealed: the body behind a 2px divider rule, indented 12, under a
// "Spoilers" eyebrow with a trailing Hide. No blur, image or gradient.
interface SpoilerCoverProps {
  revealed: boolean
  onReveal: () => void
  onHide: () => void
  children: ReactNode
}

export default function SpoilerCover({ revealed, onReveal, onHide, children }: SpoilerCoverProps) {
  if (!revealed) {
    return (
      <button
        type="button"
        onClick={onReveal}
        className="no-touch-target w-full flex items-center gap-3 text-left bg-[var(--color-bg-raised)] border border-dashed border-[var(--color-divider)] rounded-input px-4 py-[14px]"
      >
        <Icon name="ic_visibility_off" className="text-[var(--color-text-meta)]" />
        <span className="flex flex-col">
          <span className="t-label text-[var(--color-label-variant)]">Contains spoilers</span>
          <span className="t-caption">Click to reveal</span>
        </span>
      </button>
    )
  }

  return (
    <div className="border-l-2 border-[var(--color-divider)] pl-3">
      <div className="flex items-center gap-1.5 mb-1">
        <Icon name="ic_visibility" size={16} className="text-[var(--color-text-meta)]" />
        <span className="t-eyebrow flex-1 text-[var(--color-text-meta)]">Spoilers</span>
        <button
          type="button"
          onClick={onHide}
          className="no-touch-target t-label text-[var(--color-label-variant)] hover:underline"
        >
          Hide
        </button>
      </div>
      {children}
    </div>
  )
}
