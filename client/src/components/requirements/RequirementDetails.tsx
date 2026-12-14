'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { getRequirement, getRequirementHistory } from '@/lib/api';
import { formatCurrency, formatDateTime, getErrorMessage } from '@/lib/format';
import type { BookingHistory, Requirement } from '@/types';
import BookingHistoryTimeline from '@/components/booking-history/BookingHistoryTimeline';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/dashboard/FeedbackStates';
import StatusBadge from '@/components/dashboard/StatusBadge';
import ProposalTable from './ProposalTable';
import { useRole } from '@/components/dashboard/RoleProvider';

export default function RequirementDetails({ requirementId }: { requirementId: string }) {
  const [requirement, setRequirement] = useState<Requirement | null>(null);
  const [history, setHistory] = useState<BookingHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { role } = useRole();

  const loadDetails = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const [requirementData, historyData] = await Promise.all([
        getRequirement(requirementId, { signal }),
        getRequirementHistory(requirementId, { signal }),
      ]);
      setRequirement(requirementData);
      setHistory(historyData);
    } catch (loadError) {
      if (signal?.aborted) return;
      setError(getErrorMessage(loadError));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [requirementId]);

  useEffect(() => {
    const controller = new AbortController();
    void loadDetails(controller.signal);
    return () => controller.abort();
  }, [loadDetails]);

  if (loading) {
    return <LoadingState label="Loading requirement details" />;
  }

  if (error) {
    return (
      <div className="details-page">
        <Link className="back-link" href="/">
          <span aria-hidden="true">←</span> All requirements
        </Link>
        <ErrorState message={error} onRetry={() => void loadDetails()} />
      </div>
    );
  }

  if (!requirement) {
    return (
      <div className="details-page">
        <Link className="back-link" href="/">
          <span aria-hidden="true">←</span> All requirements
        </Link>
        <EmptyState
          title="Requirement not found"
          message="It may have been removed or the link may be incorrect."
        />
      </div>
    );
  }

  const activeProposals = requirement.remainingActiveProposals ?? [];
  const proposalList = requirement.proposals ?? [];
  const reassignmentsMax = requirement.maxReassignmentCount || 2;
  const reassignmentProgress = Math.min(
    (requirement.reassignmentCount / reassignmentsMax) * 100,
    100,
  );

  return (
    <div className="details-page">
      <Link className="back-link" href="/">
        <span aria-hidden="true">←</span> All requirements
      </Link>

      <section className="details-heading">
        <div>
          <p className="eyebrow">EVENT REQUIREMENT</p>
          <h2>{requirement.title}</h2>
          <p className="details-subtitle">
            {requirement.category} <span>·</span> {requirement.city}
          </p>
        </div>
        <StatusBadge status={requirement.status} />
      </section>

      <section className="detail-grid" aria-label="Requirement information">
        <article className="detail-card detail-card-primary">
          <div className="detail-card-label">Event date &amp; time</div>
          <strong>{formatDateTime(requirement.eventStartTime)}</strong>
          <span>Local time</span>
        </article>
        <article className="detail-card">
          <div className="detail-card-label">Category</div>
          <strong>{requirement.category}</strong>
          <span>Event type</span>
        </article>
        <article className="detail-card">
          <div className="detail-card-label">City</div>
          <strong>{requirement.city}</strong>
          <span>Event location</span>
        </article>
        <article className="detail-card">
          <div className="detail-card-label">Reassignments</div>
          <strong>
            {requirement.reassignmentCount} / {reassignmentsMax}
          </strong>
          <span className="progress-track" aria-label={`${requirement.reassignmentCount} of ${reassignmentsMax} reassignments used`}>
            <span style={{ width: `${reassignmentProgress}%` }} />
          </span>
        </article>
      </section>

      <section className="booking-layout">
        <article className="booking-card">
          <div className="section-heading-inline">
            <div>
              <p className="eyebrow">CURRENT BOOKING</p>
              <h2>Booking overview</h2>
            </div>
            <StatusBadge status={requirement.status} />
          </div>
          {requirement.currentlyBookedProfessional ? (
            <div className="current-booking">
              <span className="booking-avatar" aria-hidden="true">
                {requirement.currentlyBookedProfessional
                  .split(' ')
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join('')
                  .toUpperCase()}
              </span>
              <div className="booking-person">
                <span>Booked professional</span>
                <strong>{requirement.currentlyBookedProfessional}</strong>
              </div>
              <div className="booking-quote">
                <span>Agreed quote</span>
                <strong>{formatCurrency(requirement.currentlyBookedQuoteAmount)}</strong>
              </div>
            </div>
          ) : (
            <div className="booking-empty">
              <span className="booking-empty-mark" aria-hidden="true">
                —
              </span>
              <div>
                <strong>No professional currently booked</strong>
                <p>
                  {activeProposals.length
                    ? `${activeProposals.length} active proposals are available.`
                    : 'There are no active proposals for this event.'}
                </p>
              </div>
            </div>
          )}
        </article>

        <aside className="reassignment-card">
          <p className="eyebrow">DEMO PERMISSIONS</p>
          {role === 'ADMIN' ? (
            <>
              <h2>Admin actions unavailable</h2>
              <p>
                The connected backend currently exposes read APIs only. Cancellation,
                reassignment and demo-token authorization routes are not available, so
                no booking changes can be submitted from this screen.
              </p>
              <button className="button button-primary" type="button" disabled>
                {requirement.currentlyBookedProfessional
                  ? 'Cancel booking'
                  : 'Select replacement'}
              </button>
            </>
          ) : (
            <>
              <h2>Read-only access</h2>
              <p>
                You can review the requirement, proposals and full booking history.
                Booking changes are reserved for administrators.
              </p>
            </>
          )}
        </aside>
      </section>

      <section className="data-panel detail-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">PROPOSALS</p>
            <h2>Professional responses</h2>
            <p className="panel-description">
              {proposalList.length} {proposalList.length === 1 ? 'proposal' : 'proposals'} received
            </p>
          </div>
          <span className="active-count">
            {requirement.remainingActiveProposalCount} active
          </span>
        </div>
        <ProposalTable proposals={proposalList} />
      </section>

      <section className="data-panel detail-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">AUDIT TRAIL</p>
            <h2>Booking history</h2>
            <p className="panel-description">
              Events from the backend audit log, in chronological order.
            </p>
          </div>
          <span className="result-count">{history.length} events</span>
        </div>
        <BookingHistoryTimeline history={history} />
      </section>
    </div>
  );
}
