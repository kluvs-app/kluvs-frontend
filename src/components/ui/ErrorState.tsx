import EmptyState from './EmptyState'
import Button from './Button'

// Page-level "couldn't load this" state — EmptyState with the error illustration and a Retry
// action. A failure while offline gets its own illustration (`isNoConnection`).
interface ErrorStateProps {
  message: string
  isNoConnection?: boolean
  onRetry?: () => void
  compact?: boolean
  inline?: boolean
  className?: string
}

export default function ErrorState({ message, isNoConnection = false, onRetry, compact, inline, className }: ErrorStateProps) {
  return (
    <EmptyState
      heading="Something went wrong."
      body={message}
      illustration={isNoConnection ? 'connection-error' : 'error'}
      action={onRetry && <Button variant="primary" onClick={onRetry}>Retry</Button>}
      compact={compact}
      inline={inline}
      className={className}
    />
  )
}
