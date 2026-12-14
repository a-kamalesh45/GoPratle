import type { BookingAction, ProposalStatus, RequirementStatus } from '@/types';

type StatusValue = ProposalStatus | RequirementStatus | BookingAction;

const labels: Record<StatusValue, string> = {
  OPEN: 'Open',
  BOOKED: 'Booked',
  COMPLETED: 'Completed',
  ACTIVE: 'Active',
  CANCELLED: 'Cancelled',
  REPLACED: 'Replaced',
};

export default function StatusBadge({ status }: { status: StatusValue }) {
  return (
    <span className={`status-badge status-${status.toLowerCase()}`}>
      <span className="status-dot" />
      {labels[status]}
    </span>
  );
}
