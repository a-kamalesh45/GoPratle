import type { BookingHistory } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/format';
import { EmptyState } from '@/components/dashboard/FeedbackStates';
import StatusBadge from '@/components/dashboard/StatusBadge';

function getEventTitle(entry: BookingHistory, index: number) {
  if (entry.action === 'CANCELLED') return 'Booking cancelled';
  if (entry.action === 'REPLACED') return 'Professional replaced';
  return index === 0 ? 'Original booking' : 'Professional booked';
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
        message="Booking and cancellation events will be recorded here."
      />
    );
  }

  return (
    <ol className="history-timeline" aria-label="Booking history, oldest first">
      {history.map((entry, index) => (
        <li className="history-entry" key={entry._id}>
          <span
            className={`timeline-marker timeline-marker-${entry.action.toLowerCase()}`}
            aria-hidden="true"
          />
          <article className="history-card">
            <div className="history-card-heading">
              <div>
                <p className="history-event-label">{getEventTitle(entry, index)}</p>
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
              Performed by <strong>{entry.performedBy || 'Not recorded'}</strong>
            </p>
          </article>
        </li>
      ))}
    </ol>
  );
}
