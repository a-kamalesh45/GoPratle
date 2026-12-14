'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import {
  adminOverrideCancelByBooking,
  adminResolveCancellationRequest,
  getBooking,
  getBookings,
  getCancellationRequests,
  requestBookingCancellation,
  respondToCancellationRequest,
} from '@/lib/api';
import { formatCurrency, formatDate, formatDateTime, getErrorMessage } from '@/lib/format';
import type { Booking, CancellationRequest } from '@/types';
import EditorialModal from '@/components/dashboard/EditorialModal';
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from '@/components/dashboard/FeedbackStates';
import { useRole } from '@/components/dashboard/RoleProvider';
import StatusBadge from '@/components/dashboard/StatusBadge';
import { ContextDrawer } from '@/components/ui/FormControls';

export default function BookingsPage() {
  const { role, token, account } = useRole();
  const [tab, setTab] = useState<'bookings' | 'cancellations'>('bookings');
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [requests, setRequests] = useState<CancellationRequest[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Cancellation request modal
  const [targetBooking, setTargetBooking] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelExplanation, setCancelExplanation] = useState('');

  // Response / Admin resolve modal
  const [respondingRequest, setRespondingRequest] =
    useState<CancellationRequest | null>(null);
  const [responseNotes, setResponseNotes] = useState('');

  // Booking chain drawer
  const [inspectedBooking, setInspectedBooking] = useState<Booking | null>(null);

  const requestKey = `${role}:${token}:${reloadNonce}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    let active = true;

    async function load() {
      try {
        const [bookingData, reqData] = await Promise.all([
          getBookings({}, { signal: controller.signal, token }),
          getCancellationRequests({}, { signal: controller.signal, token }),
        ]);
        if (!active) return;
        setBookings(bookingData);
        setRequests(reqData);
        setError(null);
      } catch (err) {
        if (controller.signal.aborted || !active) return;
        setError(getErrorMessage(err));
      } finally {
        if (active && !controller.signal.aborted) {
          setLoadedKey(requestKey);
        }
      }
    }

    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [token, requestKey]);

  async function handleSubmitCancelRequest(event: FormEvent) {
    event.preventDefault();
    if (!targetBooking) return;
    setBannerError(null);
    setBannerSuccess(null);
    setSubmitting(true);
    try {
      if (role === 'ADMIN') {
        await adminOverrideCancelByBooking(targetBooking._id, cancelReason, {
          token,
        });
        setBannerSuccess('Administrative override cancellation completed.');
      } else {
        await requestBookingCancellation(
          targetBooking._id,
          { reason: cancelReason, explanation: cancelExplanation },
          { token },
        );
        setBannerSuccess(
          'Cancellation request submitted. The booking remains active until confirmed by the counterparty.',
        );
      }
      setTargetBooking(null);
      setCancelReason('');
      setCancelExplanation('');
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setBannerError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRespond(
    requestItem: CancellationRequest,
    decision: 'ACCEPT' | 'REJECT',
  ) {
    setBannerError(null);
    setBannerSuccess(null);
    setSubmitting(true);
    try {
      if (role === 'ADMIN') {
        await adminResolveCancellationRequest(
          requestItem._id,
          { decision, reason: responseNotes },
          { token },
        );
        setBannerSuccess(`Admin resolved cancellation request (${decision}).`);
      } else {
        await respondToCancellationRequest(
          requestItem._id,
          { decision, responseReason: responseNotes },
          { token },
        );
        setBannerSuccess(
          decision === 'ACCEPT'
            ? 'Cancellation accepted. Booking cancelled and requirement reopened.'
            : 'Cancellation rejected. Booking remains active.',
        );
      }
      setRespondingRequest(null);
      setResponseNotes('');
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setBannerError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function openChainDrawer(bookingId: string) {
    try {
      const full = await getBooking(bookingId, { token });
      setInspectedBooking(full);
    } catch (err) {
      setBannerError(getErrorMessage(err));
    }
  }

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;

  return (
    <div className="dashboard-page">
      <section className="page-intro">
        <div>
          <p className="eyebrow">Engagement ledger</p>
          <h2>Bookings &amp; cancellations</h2>
          <p className="page-description">
            Inspect confirmed bookings, immutable replacement chains, and
            two-party cancellation workflows.
          </p>
        </div>
        <div className="tab-switcher" role="tablist" aria-label="Booking sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'bookings'}
            className={`tab-pill${tab === 'bookings' ? ' tab-pill-active' : ''}`}
            onClick={() => setTab('bookings')}
          >
            Bookings ({bookings.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'cancellations'}
            className={`tab-pill${tab === 'cancellations' ? ' tab-pill-active' : ''}`}
            onClick={() => setTab('cancellations')}
          >
            Cancellation requests ({pendingCount} pending)
          </button>
        </div>
      </section>

      {bannerSuccess ? (
        <div className="banner banner-success" role="status">
          <span>{bannerSuccess}</span>
        </div>
      ) : null}
      {bannerError ? (
        <div className="banner banner-error" role="alert">
          <span>{bannerError}</span>
        </div>
      ) : null}

      {tab === 'bookings' ? (
        <section className="data-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Booking lineage</p>
              <h2>All bookings &amp; replacements</h2>
            </div>
            {!loading && !error ? (
              <span className="result-count">{bookings.length} records</span>
            ) : null}
          </div>

          {loading ? (
            <TableSkeleton />
          ) : error ? (
            <ErrorState message={error} onRetry={() => setReloadNonce((n) => n + 1)} />
          ) : bookings.length === 0 ? (
            <EmptyState
              title="No bookings recorded"
              message="Confirmed professional engagements will appear here with full replacement lineage."
            />
          ) : (
            <div className="table-scroll">
              <table className="requirements-table">
                <thead>
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">Client</th>
                    <th scope="col">Professional</th>
                    <th scope="col">Fee</th>
                    <th scope="col">Lineage</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((booking) => (
                    <tr key={booking._id}>
                      <td>
                        {booking.requirement ? (
                          <Link
                            className="event-title-link"
                            href={`/requirements/${encodeURIComponent(booking.requirement._id)}`}
                          >
                            {booking.requirement.title}
                          </Link>
                        ) : (
                          'Event'
                        )}
                        <div className="proposal-id">
                          {booking.requirement?.city || '—'} ·{' '}
                          {booking.requirement?.eventStartTime
                            ? formatDate(booking.requirement.eventStartTime)
                            : '—'}
                        </div>
                      </td>
                      <td>{booking.clientName || booking.clientId}</td>
                      <td>{booking.professionalName}</td>
                      <td className="amount-cell">
                        {formatCurrency(booking.quoteAmount)}
                      </td>
                      <td>
                        <span>
                          {booking.reassignmentNumber === 0
                            ? 'Initial'
                            : `Replacement #${booking.reassignmentNumber}`}
                        </span>
                        {booking.previousBooking ? (
                          <div className="proposal-id">
                            Replaces {booking.previousBooking.professionalName}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <StatusBadge status={booking.status} />
                        {booking.pendingCancellationRequest ? (
                          <div className="cancellation-note">
                            Cancellation pending
                          </div>
                        ) : null}
                      </td>
                      <td className="proposal-action-cell">
                        <button
                          type="button"
                          className="button button-secondary button-sm"
                          onClick={() => void openChainDrawer(booking._id)}
                        >
                          Lineage
                        </button>
                        {booking.status === 'BOOKED' &&
                        !booking.pendingCancellationRequest ? (
                          <button
                            type="button"
                            className="button button-danger button-sm"
                            onClick={() => {
                              setTargetBooking(booking);
                              setCancelReason('');
                              setCancelExplanation('');
                            }}
                          >
                            {role === 'ADMIN' ? 'Override cancel' : 'Request cancel'}
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="data-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Two-party approvals</p>
              <h2>Cancellation requests</h2>
            </div>
            {!loading && !error ? (
              <span className="result-count">{requests.length} requests</span>
            ) : null}
          </div>

          {loading ? (
            <TableSkeleton />
          ) : error ? (
            <ErrorState message={error} onRetry={() => setReloadNonce((n) => n + 1)} />
          ) : requests.length === 0 ? (
            <EmptyState
              title="No cancellation requests"
              message="Requests initiated by clients or professionals appear here for mutual review."
            />
          ) : (
            <div className="disputes-list">
              {requests.map((item) => {
                const canRespond =
                  item.status === 'PENDING' &&
                  (role === 'ADMIN' || item.requestedBy !== account.id);
                return (
                  <article className="dispute-card" key={item._id}>
                    <div className="dispute-card-header">
                      <div>
                        <p className="eyebrow">
                          Initiated by {item.requestedByName} ({item.requestedByRole})
                          {item.resolvedByAdmin ? ' · Resolved by Admin' : ''}
                        </p>
                        <h3>
                          {item.requirement?.title || 'Booked engagement'} ·{' '}
                          {item.booking?.professionalName || ''}
                        </h3>
                        <div className="history-meta">
                          <span>
                            Fee: {formatCurrency(item.booking?.quoteAmount)}
                          </span>
                          <span>Requested {formatDateTime(item.createdAt)}</span>
                          {item.respondedAt ? (
                            <span>
                              Responded {formatDateTime(item.respondedAt)} by{' '}
                              {item.respondedByName}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>

                    <p className="history-reason">
                      <strong>Cancellation reason</strong>
                      {item.reason}
                      {item.explanation ? ` — ${item.explanation}` : ''}
                    </p>

                    {item.adminReason || item.responseReason ? (
                      <p className="history-reason dispute-resolution">
                        <strong>
                          {item.resolvedByAdmin
                            ? 'Admin resolution'
                            : 'Response note'}
                        </strong>
                        {item.adminReason || item.responseReason}
                      </p>
                    ) : null}

                    <div className="admin-inline-actions">
                      {item.requirement ? (
                        <Link
                          className="button button-secondary button-sm"
                          href={`/requirements/${encodeURIComponent(item.requirement._id)}`}
                        >
                          Open event dossier
                        </Link>
                      ) : null}
                      {canRespond ? (
                        <button
                          type="button"
                          className="button button-action button-sm"
                          onClick={() => {
                            setRespondingRequest(item);
                            setResponseNotes('');
                          }}
                        >
                          {role === 'ADMIN' ? 'Admin resolve' : 'Respond (Accept / Reject)'}
                        </button>
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Request Cancellation Modal */}
      <EditorialModal
        open={Boolean(targetBooking)}
        eyebrow={role === 'ADMIN' ? 'ADMIN OVERRIDE' : 'CANCELLATION REQUEST'}
        title={
          role === 'ADMIN'
            ? 'Override cancel booking'
            : 'Request booking cancellation'
        }
        description={
          targetBooking
            ? `${targetBooking.requirement?.title || 'Event'} · ${targetBooking.professionalName}`
            : ''
        }
        onClose={() => setTargetBooking(null)}
      >
        <form
          className="form-grid"
          onSubmit={(e) => void handleSubmitCancelRequest(e)}
        >
          <label className="form-field form-field-full">
            <span>Mandatory reason *</span>
            <textarea
              rows={2}
              required
              placeholder="Explain why cancellation is needed..."
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </label>
          {role !== 'ADMIN' ? (
            <label className="form-field form-field-full">
              <span>Additional explanation (optional)</span>
              <textarea
                rows={2}
                placeholder="Context for the counterparty..."
                value={cancelExplanation}
                onChange={(e) => setCancelExplanation(e.target.value)}
              />
            </label>
          ) : null}
          <div className="form-actions form-field-full">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setTargetBooking(null)}
            >
              Back
            </button>
            <button
              type="submit"
              className="button button-danger"
              disabled={submitting || !cancelReason.trim()}
            >
              {submitting
                ? 'Submitting...'
                : role === 'ADMIN'
                  ? 'Confirm override cancel'
                  : 'Send cancellation request'}
            </button>
          </div>
        </form>
      </EditorialModal>

      {/* Respond / Admin Resolve Modal */}
      <EditorialModal
        open={Boolean(respondingRequest)}
        eyebrow={role === 'ADMIN' ? 'ADMIN RESOLUTION' : 'RESPOND TO REQUEST'}
        title={
          role === 'ADMIN'
            ? 'Resolve cancellation request'
            : 'Accept or reject cancellation'
        }
        description={
          respondingRequest
            ? `Requested by ${respondingRequest.requestedByName}: "${respondingRequest.reason}"`
            : ''
        }
        onClose={() => setRespondingRequest(null)}
      >
        <div className="form-grid">
          <label className="form-field form-field-full">
            <span>
              {role === 'ADMIN'
                ? 'Mandatory admin reason *'
                : 'Response note (optional)'}
            </span>
            <textarea
              rows={2}
              placeholder={
                role === 'ADMIN'
                  ? 'Provide mandatory audit reason...'
                  : 'Optional explanation...'
              }
              value={responseNotes}
              onChange={(e) => setResponseNotes(e.target.value)}
            />
          </label>
          <div className="form-actions form-field-full">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setRespondingRequest(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button-secondary"
              disabled={
                submitting || (role === 'ADMIN' && !responseNotes.trim())
              }
              onClick={() =>
                respondingRequest &&
                void handleRespond(respondingRequest, 'REJECT')
              }
            >
              Reject cancellation
            </button>
            <button
              type="button"
              className="button button-danger"
              disabled={
                submitting || (role === 'ADMIN' && !responseNotes.trim())
              }
              onClick={() =>
                respondingRequest &&
                void handleRespond(respondingRequest, 'ACCEPT')
              }
            >
              Accept &amp; cancel booking
            </button>
          </div>
        </div>
      </EditorialModal>

      {/* Booking Lineage Drawer */}
      <ContextDrawer
        open={Boolean(inspectedBooking)}
        eyebrow="BOOKING LINEAGE"
        title={inspectedBooking?.requirement?.title || 'Booking record'}
        subtitle={`Current status: ${inspectedBooking?.status || ''}`}
        onClose={() => setInspectedBooking(null)}
      >
        {inspectedBooking ? (
          <div className="pro-drawer-content">
            <div className="pro-drawer-stats">
              <div>
                <span>Client</span>
                <strong>{inspectedBooking.clientName}</strong>
              </div>
              <div>
                <span>Professional</span>
                <strong>{inspectedBooking.professionalName}</strong>
              </div>
              <div>
                <span>Fee</span>
                <strong>{formatCurrency(inspectedBooking.quoteAmount)}</strong>
              </div>
              <div>
                <span>Reassignment #</span>
                <strong>{inspectedBooking.reassignmentNumber}</strong>
              </div>
            </div>

            {inspectedBooking.chain && inspectedBooking.chain.length > 0 ? (
              <div>
                <p className="eyebrow">COMPLETE EVENT BOOKING CHAIN</p>
                <ul className="booking-chain-list">
                  {inspectedBooking.chain.map((link) => (
                    <li key={link._id}>
                      <div>
                        <strong>{link.professionalName}</strong>
                        <span>
                          {link.reassignmentNumber === 0
                            ? 'Initial booking'
                            : `Replacement #${link.reassignmentNumber}`}
                          {link.cancellationReason
                            ? ` · Reason: ${link.cancellationReason}`
                            : ''}
                        </span>
                      </div>
                      <div className="booking-chain-right">
                        <span>{formatCurrency(link.quoteAmount)}</span>
                        <StatusBadge status={link.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {inspectedBooking.requirement ? (
              <Link
                href={`/requirements/${encodeURIComponent(inspectedBooking.requirement._id)}`}
                className="button button-action"
              >
                Open full event dossier →
              </Link>
            ) : null}
          </div>
        ) : null}
      </ContextDrawer>
    </div>
  );
}
