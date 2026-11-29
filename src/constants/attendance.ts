import type { RsvpStatus } from '../types'

/** Answer order everywhere attendance is grouped or counted. */
export const RSVP_ORDER: RsvpStatus[] = ['yes', 'maybe', 'no']

/** Roster group headings (design-system docs/attendance.md § 2). */
export const RSVP_GROUP_LABELS: Record<RsvpStatus, string> = {
  yes:   'Going',
  maybe: 'Maybe',
  no:    'Not going',
}

/** Read-only status chip on a past discussion. */
export const RSVP_CHIP_LABELS: Record<RsvpStatus, string> = {
  yes:   'Yes',
  maybe: 'Maybe',
  no:    'No',
}

/** Active tint per answer, shared by the RSVP segments and the status chip (docs/buttons.md). */
export const RSVP_TINT_CLASSES: Record<RsvpStatus, string> = {
  yes:   'bg-success-subtle text-success',
  maybe: 'bg-[var(--color-bg-elevated)] text-[var(--color-text-primary)]',
  no:    'bg-danger-subtle text-danger',
}

/** Web column: everyone is listed up to this many answers (`component.attendance.list-all-max`). */
export const ATTENDANCE_LIST_ALL_MAX = 7

/** Web column: people shown above the limit (`component.attendance.list-shown`). */
export const ATTENDANCE_LIST_SHOWN = 6
