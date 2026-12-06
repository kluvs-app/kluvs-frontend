import { useLayoutEffect, useRef, useState } from 'react'
import Avatar from './Avatar'
import { getAvatarUrl } from '../../supabase'

interface StackMember {
  id?: number | string | null
  name?: string | null
  avatar_path?: string | null
}

interface AvatarStackProps {
  members: StackMember[]
  max?: number
  size?: 'sm' | 'md'
  currentMemberId?: number | string | null
  borderColor?: string
  className?: string
  /**
   * Fill mode (design-system/docs/avatars.md § Fill mode): one centered row of `lg` avatars that
   * shows as many as fit the container's width, ending in `+N` when they don't all fit. `max`,
   * `size`, `borderColor` and `currentMemberId` don't apply. Hues follow position (avatar i gets
   * hue i % 12), for lists that carry no member ids.
   */
  fill?: boolean
  /** Fill mode: the club's member count, which can exceed `members.length` (a capped list). */
  total?: number
}

const OVERFLOW_BG = 'var(--color-text-disabled)'

// component.avatar-stack.fill: lg (40px) circles with the stack's 8px overlap
const FILL_SIZE = 40
const FILL_STEP = FILL_SIZE - 8

// The stack's 1px transparent cutout ring (component.avatar-stack.ring): each avatar but the
// first is masked 1px around the one before it, so the real background shows through.
const FILL_OVERLAP =
  '-ml-2 [-webkit-mask-image:radial-gradient(circle_at_-12px_50%,transparent_21px,black_21.5px)] [mask-image:radial-gradient(circle_at_-12px_50%,transparent_21px,black_21.5px)]'

export default function AvatarStack({
  members,
  max = 5,
  size = 'sm',
  currentMemberId,
  borderColor = 'var(--color-bg)',
  className = '',
  fill = false,
  total,
}: AvatarStackProps) {
  const rowRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  // Fill mode: the slot count follows the container's width, so measure it and re-measure on
  // every change.
  useLayoutEffect(() => {
    if (!fill || !rowRef.current) return
    const el = rowRef.current
    setWidth(el.getBoundingClientRect().width)
    const observer = new ResizeObserver(entries => {
      const entry = entries[0]
      if (entry) setWidth(entry.contentRect.width)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [fill])

  if (fill) {
    const count = total ?? members.length
    // component.avatar-stack.fill.slots: floor((width - size) / (size - 8)) + 1, at least one
    const slots = Math.max(1, Math.floor((width - FILL_SIZE) / FILL_STEP) + 1)
    const overflows = count > slots
    const shown = members.slice(0, overflows ? slots - 1 : slots)
    const extra = overflows ? count - shown.length : 0

    return (
      <div ref={rowRef} className={`flex justify-center w-full h-10 overflow-hidden ${className}`}>
        {width > 0 && (
          <div className="flex">
            {shown.map((m, i) => (
              <div key={i} className={`flex-shrink-0 rounded-full ${i > 0 ? FILL_OVERLAP : ''}`}>
                <Avatar name={m.name ?? '?'} userId={String(i)} size="lg" />
              </div>
            ))}
            {extra > 0 && (
              <div
                className={`w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center t-label bg-[var(--color-divider)] text-[var(--color-label-variant)] ${shown.length > 0 ? FILL_OVERLAP : ''}`}
              >
                +{extra}
              </div>
            )}
          </div>
        )}
      </div>
    )
  }

  const shown = members.slice(0, max)
  const extra = members.length - shown.length

  const overlapClass = size === 'sm' ? '-space-x-1.5' : '-space-x-2'
  const borderWidth = size === 'sm' ? '1.5px' : '2px'
  const pillClass = size === 'sm' ? 'w-5 h-5 text-[9px]' : 'w-6 h-6 text-[10px]'

  return (
    <div className={`flex ${overlapClass} items-center ${className}`}>
      {shown.map((m, i) => (
        <div
          key={m.id ?? i}
          className="rounded-full flex-shrink-0"
          style={{ border: `${borderWidth} solid ${borderColor}` }}
        >
          <Avatar
            name={m.name ?? '?'}
            userId={String(m.id ?? 0)}
            imageUrl={m.avatar_path ? getAvatarUrl(m.avatar_path) : null}
            isOwn={m.id != null && m.id === currentMemberId}
            size={size}
          />
        </div>
      ))}
      {extra > 0 && (
        <div
          className={`${pillClass} rounded-full flex-shrink-0 flex items-center justify-center font-medium text-white`}
          style={{ border: `${borderWidth} solid ${borderColor}`, background: OVERFLOW_BG }}
        >
          +{extra}
        </div>
      )}
    </div>
  )
}
