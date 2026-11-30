import type { AttendancePerson } from '../../utils/attendance'
import AttendanceGroups from '../AttendanceGroups'
import BaseModal from './BaseModal'

interface AttendanceRosterModalProps {
  isOpen: boolean
  onClose: () => void
  people: AttendancePerson[]
}

export default function AttendanceRosterModal({ isOpen, onClose, people }: AttendanceRosterModalProps) {
  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      title={`Attendance · ${people.length}`}
      labelId="modal-title-attendance-roster"
    >
      <div className="max-h-[60vh] overflow-y-auto">
        <AttendanceGroups people={people} />
      </div>
    </BaseModal>
  )
}
