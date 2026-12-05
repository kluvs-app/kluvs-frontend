import Icon from './ui/Icon'

export default function KluvsReadBadge({ label }: { label: string }) {
  return (
    <span
      title={label}
      aria-label={label}
      className="flex items-center justify-center w-9 h-9 rounded-full border border-primary text-primary shrink-0"
    >
      <Icon name="ic_club" size={16} />
    </span>
  )
}
