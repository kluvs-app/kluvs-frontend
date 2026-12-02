import BaseModal from './BaseModal'
import Button from '../ui/Button'

// Confirms leaving the composer with unsaved text (design-system/docs/posts.md § 4).
interface DiscardPostModalProps {
  isOpen: boolean
  onClose: () => void
  onPostDiscarded: () => void
}

export default function DiscardPostModal({ isOpen, onClose, onPostDiscarded }: DiscardPostModalProps) {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title="Discard this post?"
      titleVariant="danger"
      labelId="modal-title-discard-post"
      footer={
        <>
          <Button variant="text" onClick={onClose}>Keep Writing</Button>
          <Button
            variant="danger"
            onClick={() => {
              onClose()
              onPostDiscarded()
            }}
          >
            Discard
          </Button>
        </>
      }
    >
      <p className="t-body-m text-[var(--color-text-primary)]">
        What you’ve written will be lost.
      </p>
    </BaseModal>
  )
}
