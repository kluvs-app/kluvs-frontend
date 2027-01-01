/**
 * Copper corner on the cover of a book read, or being read, with Kluvs. The drawing is
 * design-system/assets/book-cover-corner.svg; it covers the mark stamped on the no-cover board.
 */
export default function KluvsReadCorner({ label }: { label: string }) {
  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={label}
      className="absolute top-0 right-0 z-10 w-[40%] h-auto text-[var(--color-bg)]"
    >
      <title>{label}</title>
      <polygon points="0,0 100,0 100,100" fill="var(--color-primary)" />
      <g transform="translate(68.853,31.147) rotate(-135) scale(0.11200) translate(-197.206,-176.010)" fill="currentColor" stroke="currentColor" strokeWidth="14" strokeLinejoin="round">
        <polygon fill="none" points="11,68.51 110.6,11 197.21,61 283.81,11 383.41,68.51 383.41,183.52 296.81,233.52 296.81,333.52 197.21,391.02 97.6,333.52 97.6,233.52 11,183.52" />
        <polygon stroke="none" points="191.58,79.26 191.58,172.76 110.6,219.51 29.63,172.76 29.63,79.26 110.6,32.51" />
        <polygon stroke="none" points="364.78,79.26 364.78,172.76 283.81,219.51 202.83,172.76 202.83,79.26 283.81,32.51" />
        <polygon stroke="none" points="278.18,229.26 278.18,322.76 197.21,369.51 116.23,322.76 116.23,229.26 197.21,182.51" />
      </g>
    </svg>
  )
}
