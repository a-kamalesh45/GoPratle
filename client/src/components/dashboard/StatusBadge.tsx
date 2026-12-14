import type {
  AccountStatus,
  AvailabilityStatus,
  BookingAction,
  BookingStatus,
  CancellationRequestStatus,
  DisputeStatus,
  ProposalStatus,
  RequirementStatus,
} from '@/types';

type StatusValue =
  | ProposalStatus
  | RequirementStatus
  | BookingAction
  | BookingStatus
  | CancellationRequestStatus
  | DisputeStatus
  | AvailabilityStatus
  | AccountStatus
  | 'REVIEWED'
  | 'FLAGGED'
  | 'DISPUTED';

const labels: Record<StatusValue, string> = {
  OPEN: 'Open',
  BOOKED: 'Booked',
  COMPLETED: 'Completed',
  ACTIVE: 'Active',
  CANCELLED: 'Cancelled',
  REPLACED: 'Replaced',
  PENDING: 'Pending',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  UNDER_REVIEW: 'Under review',
  RESOLVED: 'Resolved',
  DISMISSED: 'Dismissed',
  REVIEWED: 'Reviewed',
  FLAGGED: 'Flagged',
  DISPUTED: 'Disputed',
  AVAILABLE: 'Available',
  LIMITED: 'Limited',
  UNAVAILABLE: 'Unavailable',
  SUSPENDED: 'Suspended',
};

export default function StatusBadge({ status }: { status: StatusValue }) {
  return (
    <span className={`status-badge status-${status.toLowerCase().replace('_', '-')}`}>
      <span className="status-dot" />
      {labels[status] || status}
    </span>
  );
}
