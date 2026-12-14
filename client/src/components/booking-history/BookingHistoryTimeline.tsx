import type { BookingHistory } from '@/types';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format';
import { EmptyState } from '@/components/dashboard/FeedbackStates';
import StatusBadge from '@/components/dashboard/StatusBadge';

function getEventTitle(entry: BookingHistory, index: number) {
  if (entry.action === 'CANCELLED') {
    return entry.isOverride ? 'Admin override cancellation' : 'Booking cancelled';
  }
  if (entry.action === 'REPLACED') return 'Professional replaced';
  if (entry.isOverride) return 'Admin override assignment';
  return index === 0 || entry.bookingType === 'INITIAL'
    ? 'Original booking'
    : 'Replacement booked';
}

export default function BookingHistoryTimeline({
  history,
}: {
  history: BookingHistory[];
}) {
  if (history.length === 0) {
    return (
      <EmptyState
        title="No booking history"
        message="Booking, cancellation, and reassignment records will appear here chronologically."
      />
    );
  }

  return (
    <ol className="history-timeline" aria-label="Booking history, oldest first">
      {history.map((entry, index) => (
        <li className="history-entry" key={entry._id}>
          <div className="history-timestamp-col">
            <time dateTime={entry.createdAt}>{formatDate(entry.createdAt)}</time>
            <span>
              {(entry.bookingType || entry.action).toLowerCase().replace('_', ' ')}
            </span>
          </div>
          <span
            className={`timeline-marker timeline-marker-${entry.action.toLowerCase()}`}
            aria-hidden="true"
          />
          <div className="history-entry-body">
            <div className="history-card-heading">
              <div>
                <p className="history-event-label">
                  {getEventTitle(entry, index)}
                  {entry.lateCancellation ? ' · Within 24h cutoff' : ''}
                </p>
                <h3>{entry.professionalName}</h3>
              </div>
              <StatusBadge status={entry.action} />
            </div>
            <div className="history-meta">
              <span>{formatCurrency(entry.quoteAmount)}</span>
              <span>Proposal {entry.proposalId.slice(-6)}</span>
              <time dateTime={entry.createdAt}>
                {formatDateTime(entry.createdAt)}
              </time>
            </div>
            {entry.reason ? (
              <p className="history-reason">
                <strong>Reason</strong>
                {entry.reason}
              </p>
            ) : null}
            <p className="history-actor">
              Recorded by{' '}
              <strong>
                {entry.performedByName || entry.performedBy || 'System'}
              </strong>
              {entry.performedByRole ? ` · ${entry.performedByRole.toLowerCase()}` : ''}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
