// Every icon the web app draws — design-system/docs/icons.md. Kluvs icons live in public/icons/
// and other companies' marks in public/brands/, both copied from design-system/assets/ under
// the same file names. Drawn as a CSS mask over currentColor, so an icon takes its context's
// text color; brand_google keeps its own four colors and is drawn as an image.

export type IconName =
  | 'ic_add'
  | 'ic_ai'
  | 'ic_android'
  | 'ic_back'
  | 'ic_book'
  | 'ic_book_outlined'
  | 'ic_camera'
  | 'ic_channel'
  | 'ic_check'
  | 'ic_chevron_down'
  | 'ic_chevron_right'
  | 'ic_chevron_up'
  | 'ic_close'
  | 'ic_club'
  | 'ic_club_outlined'
  | 'ic_delete'
  | 'ic_discussion'
  | 'ic_edit'
  | 'ic_error'
  | 'ic_external_link'
  | 'ic_forward'
  | 'ic_help'
  | 'ic_info'
  | 'ic_iphone'
  | 'ic_join'
  | 'ic_like'
  | 'ic_like_outlined'
  | 'ic_link'
  | 'ic_location'
  | 'ic_lock'
  | 'ic_more'
  | 'ic_notes'
  | 'ic_offline'
  | 'ic_profile'
  | 'ic_profile_outlined'
  | 'ic_reading'
  | 'ic_reading_history'
  | 'ic_reading_off'
  | 'ic_ready'
  | 'ic_schedule'
  | 'ic_search'
  | 'ic_session'
  | 'ic_shelf'
  | 'ic_shelf_outlined'
  | 'ic_sign_out'
  | 'ic_theme_dark'
  | 'ic_theme_light'
  | 'ic_visibility'
  | 'ic_visibility_off'
  | 'ic_web'

export type BrandName =
  | 'brand_apple'
  | 'brand_discord'
  | 'brand_github'
  | 'brand_google'
  | 'brand_instagram'
  | 'brand_tiktok'
  | 'brand_x'

// Icons marked "mirror" in the registry point in a reading direction.
const MIRRORED: ReadonlySet<string> = new Set(['ic_back', 'ic_forward', 'ic_external_link', 'ic_chevron_right'])

interface IconProps {
  name: IconName | BrandName
  /** Rendered width and height in px. */
  size?: number
  className?: string
  /** Accessible name. Without one the icon is decorative and hidden from assistive tech. */
  label?: string
}

export default function Icon({ name, size = 20, className = '', label }: IconProps) {
  const src = name.startsWith('brand_') ? `/brands/${name}.svg` : `/icons/${name}.svg`

  if (name === 'brand_google') {
    return <img src={src} alt={label ?? ''} width={size} height={size} className={`shrink-0 ${className}`} />
  }

  const mask = `url(${src}) center / contain no-repeat`
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }

  return (
    <span
      {...a11y}
      data-icon={name}
      className={`inline-block shrink-0 bg-current ${MIRRORED.has(name) ? 'rtl:-scale-x-100' : ''} ${className}`}
      style={{ width: size, height: size, mask, WebkitMask: mask }}
    />
  )
}
