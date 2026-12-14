'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  adminOverrideCancel,
  adminOverrideReassign,
  adminOverrideRequirement,
  adminResolveCancellationRequest,
  createDispute,
  getProfessionalPublicProfile,
  getRequirement,
  getRequirementHistory,
  getRequirementMetadata,
  reassignRequirementBooking,
  requestBookingCancellation,
  respondToCancellationRequest,
  selectInitialProfessional,
  submitProposal,
  updateProposal,
  withdrawProposal,
} from '@/lib/api';
import { formatCurrency, formatDateTime, getErrorMessage } from '@/lib/format';
import type {
  BookingHistory,
  DisputeCategory,
  ProfessionalProfile,
  Proposal,
  Requirement,
  RequirementMetadata,
} from '@/types';
import BookingHistoryTimeline from '@/components/booking-history/BookingHistoryTimeline';
import EditorialModal from '@/components/dashboard/EditorialModal';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/dashboard/FeedbackStates';
import RequirementFormModal from '@/components/dashboard/RequirementFormModal';
import { useRole } from '@/components/dashboard/RoleProvider';
import StatusBadge from '@/components/dashboard/StatusBadge';
import { ContextDrawer, MultiSelectTags } from '@/components/ui/FormControls';
import ProposalTable from './ProposalTable';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export default function RequirementDetails({
  requirementId,
}: {
  requirementId: string;
}) {
  const { role, token, account } = useRole();
  const [requirement, setRequirement] = useState<Requirement | null>(null);
  const [history, setHistory] = useState<BookingHistory[]>([]);
  const [metadata, setMetadata] = useState<RequirementMetadata | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [loadedAt, setLoadedAt] = useState<number>(0);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyProposalId, setBusyProposalId] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  const [cancelReason, setCancelReason] = useState('');
  const [cancelExplanation, setCancelExplanation] = useState('');
  const [responseReason, setResponseReason] = useState('');

  const [quoteAmount, setQuoteAmount] = useState('');
  const [proposalDescription, setProposalDescription] = useState('');
  const [proposalServices, setProposalServices] = useState<string[]>([]);
  const [proposalAvailability, setProposalAvailability] = useState(
    'Confirmed available for full event schedule',
  );
  const [editingMyProposal, setEditingMyProposal] = useState(false);

  const [showEditModal, setShowEditModal] = useState(false);
  const [showCompareDrawer, setShowCompareDrawer] = useState(false);
  const [inspectedPro, setInspectedPro] = useState<ProfessionalProfile | null>(
    null,
  );
  const [inspectedProName, setInspectedProName] = useState<string>('');
  const [loadingProDrawer, setLoadingProDrawer] = useState(false);

  const [overrideReason, setOverrideReason] = useState('');
  const [overrideProposalId, setOverrideProposalId] = useState('');
  const [overrideStatus, setOverrideStatus] = useState('COMPLETED');

  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeCategory, setDisputeCategory] =
    useState<DisputeCategory>('LATE_CANCELLATION');
  const [disputeSubject, setDisputeSubject] = useState('');
  const [disputeDescription, setDisputeDescription] = useState('');

  const requestKey = `${requirementId}:${token}:${reloadNonce}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    let active = true;

    async function load() {
      try {
        const [requirementData, historyData, meta] = await Promise.all([
          getRequirement(requirementId, { signal: controller.signal, token }),
          getRequirementHistory(requirementId, {
            signal: controller.signal,
            token,
          }),
          getRequirementMetadata({ signal: controller.signal, token }).catch(
            () => null,
          ),
        ]);
        if (!active) return;
        setRequirement(requirementData);
        setHistory(historyData);
        if (meta) setMetadata(meta);
        setLoadedAt(Date.now());
        setError(null);
      } catch (loadError) {
        if (controller.signal.aborted || !active) return;
        setError(getErrorMessage(loadError));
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
  }, [requirementId, token, requestKey]);

  const disqualifiedProfessionalIds = useMemo(() => {
    const set = new Set<string>();
    for (const p of requirement?.proposals || []) {
      if (
        p.professionalId &&
        (p.status === 'CANCELLED' || p.status === 'REPLACED')
      ) {
        set.add(p.professionalId);
      }
    }
    for (const b of requirement?.bookings || []) {
      if (
        b.professionalId &&
        (b.status === 'CANCELLED' || b.status === 'REPLACED')
      ) {
        set.add(b.professionalId);
      }
    }
    return set;
  }, [requirement]);

  function triggerReload(successText?: string) {
    if (successText) setActionMessage(successText);
    setActionError(null);
    setReloadNonce((n) => n + 1);
  }

  async function handleInspectProfessional(proposal: Proposal) {
    if (!proposal.professionalId) return;
    setInspectedProName(proposal.professionalName);
    setInspectedPro(proposal.professionalProfile || null);
    setLoadingProDrawer(true);
    try {
      const fullProfile = await getProfessionalPublicProfile(
        proposal.professionalId,
        { token },
      );
      setInspectedPro(fullProfile);
    } catch {
      // Fallback to inline profile
    } finally {
      setLoadingProDrawer(false);
    }
  }

  if (loading) {
    return <LoadingState label="Loading event dossier" />;
  }

  if (error) {
    return (
      <div className="details-page">
        <Link className="back-link" href="/workspace">
          <span aria-hidden="true">←</span> Back to overview
        </Link>
        <ErrorState
          message={error}
          onRetry={() => setReloadNonce((n) => n + 1)}
        />
      </div>
    );
  }

  if (!requirement) {
    return (
      <div className="details-page">
        <Link className="back-link" href="/workspace">
          <span aria-hidden="true">←</span> Back to overview
        </Link>
        <EmptyState
          title="Requirement not found"
          message="It may have been removed or you may not have permission to view it."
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

  const msUntilEvent =
    new Date(requirement.eventStartTime).getTime() - loadedAt;
  const isWithin24Hours = msUntilEvent <= TWENTY_FOUR_HOURS_MS;
  const hasPriorBooking =
    (requirement.bookingCount || 0) > 0 ||
    (requirement.bookings || []).length > 0 ||
    history.some((entry) => entry.action === 'BOOKED');
  const maxReassignmentsReached =
    requirement.reassignmentCount >= reassignmentsMax;

  const myProProposal =
    role === 'PROFESSIONAL'
      ? proposalList.find((p) => p.professionalId === account.id) || null
      : null;

  const activeBooking = requirement.activeBooking || null;
  const pendingCancelReq = requirement.pendingCancellationRequest || null;
  const canRespondPending = Boolean(
    pendingCancelReq &&
      role !== 'ADMIN' &&
      pendingCancelReq.requestedBy !== account.id,
  );

  let clientSelectDisabledReason: string | null = null;
  if (requirement.status !== 'OPEN') {
    clientSelectDisabledReason = 'Booking is already active or closed.';
  } else if (isWithin24Hours && role !== 'ADMIN') {
    clientSelectDisabledReason =
      'Client-initiated changes are blocked within 24 hours of the event.';
  } else if (hasPriorBooking && maxReassignmentsReached && role !== 'ADMIN') {
    clientSelectDisabledReason = `Maximum ${reassignmentsMax} reassignments reached.`;
  }

  async function handleSelectProposal(proposal: Proposal) {
    if (!requirement) return;
    setActionError(null);
    setActionMessage(null);
    setBusyProposalId(proposal._id);
    try {
      if (hasPriorBooking) {
        await reassignRequirementBooking(requirement._id, proposal._id, {
          token,
        });
        triggerReload(`Replacement booked: ${proposal.professionalName}.`);
      } else {
        await selectInitialProfessional(requirement._id, proposal._id, {
          token,
        });
        triggerReload(`Initial professional booked: ${proposal.professionalName}.`);
      }
      setShowCompareDrawer(false);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setBusyProposalId(null);
    }
  }

  async function handleRequestCancellation(event: FormEvent) {
    event.preventDefault();
    if (!requirement || !activeBooking) return;
    setActionError(null);
    setActionMessage(null);
    setSubmittingAction(true);
    try {
      await requestBookingCancellation(
        activeBooking._id,
        { reason: cancelReason, explanation: cancelExplanation },
        { token },
      );
      setCancelReason('');
      setCancelExplanation('');
      triggerReload(
        role === 'ADMIN'
          ? 'Administrative override cancellation recorded.'
          : 'Cancellation request sent. Booking remains active until confirmed.',
      );
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleRespondCancellation(decision: 'ACCEPT' | 'REJECT') {
    if (!pendingCancelReq) return;
    setActionError(null);
    setActionMessage(null);
    setSubmittingAction(true);
    try {
      await respondToCancellationRequest(
        pendingCancelReq._id,
        { decision, responseReason },
        { token },
      );
      setResponseReason('');
      triggerReload(
        decision === 'ACCEPT'
          ? 'Cancellation accepted. Booking cancelled and requirement reopened.'
          : 'Cancellation request rejected. Booking remains active.',
      );
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleAdminResolvePending(decision: 'ACCEPT' | 'REJECT') {
    if (!pendingCancelReq) return;
    setActionError(null);
    setActionMessage(null);
    setSubmittingAction(true);
    try {
      await adminResolveCancellationRequest(
        pendingCancelReq._id,
        { decision, reason: overrideReason },
        { token },
      );
      setOverrideReason('');
      triggerReload(`Admin resolved cancellation request (${decision}).`);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleSubmitOrUpdateProposal(event: FormEvent) {
    event.preventDefault();
    if (!requirement) return;
    setActionError(null);
    setActionMessage(null);
    setSubmittingAction(true);
    try {
      if (editingMyProposal && myProProposal) {
        await updateProposal(
          myProProposal._id,
          {
            quoteAmount: Number(quoteAmount),
            description: proposalDescription,
            services: proposalServices,
            availability: proposalAvailability,
          },
          { token },
        );
        setEditingMyProposal(false);
        triggerReload('Quotation updated successfully.');
      } else {
        await submitProposal(
          requirement._id,
          {
            quoteAmount: Number(quoteAmount),
            description: proposalDescription,
            services: proposalServices,
            availability: proposalAvailability,
          },
          { token },
        );
        setQuoteAmount('');
        setProposalDescription('');
        setProposalServices([]);
        triggerReload('Quotation submitted successfully.');
      }
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleWithdrawMyProposal() {
    if (!myProProposal) return;
    setActionError(null);
    setActionMessage(null);
    setSubmittingAction(true);
    try {
      await withdrawProposal(
        myProProposal._id,
        'Withdrawn by professional prior to selection',
        { token },
      );
      triggerReload('Proposal withdrawn.');
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleAdminOverrideCancel() {
    if (!requirement) return;
    setActionError(null);
    setActionMessage(null);
    setSubmittingAction(true);
    try {
      await adminOverrideCancel(requirement._id, overrideReason, { token });
      setOverrideReason('');
      triggerReload('Administrative override cancellation recorded.');
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleAdminOverrideReassign(targetProposalId?: string) {
    if (!requirement) return;
    const chosenId = targetProposalId || overrideProposalId;
    setActionError(null);
    setActionMessage(null);
    setSubmittingAction(true);
    try {
      await adminOverrideReassign(requirement._id, chosenId, overrideReason, {
        token,
      });
      setOverrideReason('');
      setOverrideProposalId('');
      triggerReload('Administrative override assignment recorded.');
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleAdminOverrideStatus(resetReassignments: boolean) {
    if (!requirement) return;
    setActionError(null);
    setActionMessage(null);
    setSubmittingAction(true);
    try {
      await adminOverrideRequirement(
        requirement._id,
        resetReassignments
          ? { resetReassignmentCount: true, reason: overrideReason }
          : { status: overrideStatus, reason: overrideReason },
        { token },
      );
      setOverrideReason('');
      triggerReload(
        resetReassignments
          ? 'Reassignment allowance reset to 0.'
          : `Requirement status overridden to ${overrideStatus}.`,
      );
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmittingAction(false);
    }
  }

  async function handleSubmitDispute(event: FormEvent) {
    event.preventDefault();
    if (!requirement) return;
    setActionError(null);
    setActionMessage(null);
    setSubmittingAction(true);
    try {
      await createDispute(
        {
          requirementId: requirement._id,
          proposalId: myProProposal?._id,
          category: disputeCategory,
          subject: disputeSubject,
          description: disputeDescription,
        },
        { token },
      );
      setDisputeSubject('');
      setDisputeDescription('');
      setShowDisputeModal(false);
      triggerReload('Dispute filed for administrator review.');
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmittingAction(false);
    }
  }

  const canRaiseDispute =
    role === 'CLIENT' ||
    role === 'ADMIN' ||
    (role === 'PROFESSIONAL' && Boolean(myProProposal));

  const canEditRequirement =
    (role === 'CLIENT' && requirement.status === 'OPEN') || role === 'ADMIN';

  return (
    <div className="details-page">
      <div className="details-topbar">
        <Link className="back-link" href="/workspace">
          <span aria-hidden="true">←</span> Back to requirements
        </Link>
        <div className="intro-actions">
          {canEditRequirement ? (
            <button
              type="button"
              className="button button-secondary button-sm"
              onClick={() => setShowEditModal(true)}
            >
              Edit requirement
            </button>
          ) : null}
          {canRaiseDispute ? (
            <button
              type="button"
              className="button button-secondary button-sm"
              onClick={() => setShowDisputeModal(true)}
            >
              Raise dispute
            </button>
          ) : null}
        </div>
      </div>

      {actionMessage ? (
        <div className="banner banner-success" role="status">
          <span>{actionMessage}</span>
        </div>
      ) : null}
      {actionError ? (
        <div className="banner banner-error" role="alert">
          <span>{actionError}</span>
        </div>
      ) : null}

      <RequirementFormModal
        open={showEditModal}
        token={token}
        initialRequirement={requirement}
        onClose={() => setShowEditModal(false)}
        onSaved={() => triggerReload('Event requirement updated.')}
      />

      {/* Open Editorial Masthead & Specification Strip */}
      <header className="dossier-masthead">
        <div className="details-heading">
          <div>
            <p className="eyebrow">Event dossier</p>
            <h2>{requirement.title}</h2>
            <p className="details-subtitle">
              {requirement.category} <span>·</span>{' '}
              {requirement.eventType || 'In-Person'} <span>·</span>{' '}
              {requirement.city}
              {requirement.venue ? ` (${requirement.venue})` : ''}
              {requirement.clientName ? (
                <>
                  {' '}
                  <span>·</span> Commissioned by {requirement.clientName}
                </>
              ) : null}
            </p>
            {requirement.description ? (
              <p className="page-description">{requirement.description}</p>
            ) : null}

            {(requirement.requiredServices?.length || requirement.tags?.length) ? (
              <div className="dossier-tags-wrap">
                {(requirement.requiredServices || []).map((svc) => (
                  <span className="service-pill" key={svc}>
                    {svc}
                  </span>
                ))}
                {(requirement.tags || []).map((tag) => (
                  <span className="tag-chip" key={tag}>
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          <StatusBadge status={requirement.status} />
        </div>

        <div className="dossier-specs-row" aria-label="Event specifications">
          <div className="dossier-spec-item">
            <span className="dossier-spec-label">Event schedule</span>
            <strong className="dossier-spec-value">
              {formatDateTime(requirement.eventStartTime)}
            </strong>
            <span className="dossier-spec-sub">
              {requirement.eventEndTime
                ? `Ends ${formatDateTime(requirement.eventEndTime)}`
                : isWithin24Hours
                  ? 'Within 24h cutoff window'
                  : 'Outside 24h cutoff window'}
            </span>
          </div>
          <div className="dossier-spec-item">
            <span className="dossier-spec-label">Expected budget</span>
            <strong className="dossier-spec-value">
              {formatCurrency(requirement.budget)}
            </strong>
            <span className="dossier-spec-sub">
              {requirement.venue || requirement.city}
            </span>
          </div>
          <div className="dossier-spec-item">
            <span className="dossier-spec-label">Submitted quotations</span>
            <strong className="dossier-spec-value">
              {requirement.remainingActiveProposalCount} active ·{' '}
              {requirement.totalProposalCount} total
            </strong>
            <span className="dossier-spec-sub">{requirement.category}</span>
          </div>
          <div className="dossier-spec-item">
            <span className="dossier-spec-label">Reassignments used</span>
            <strong className="dossier-spec-value">
              {requirement.reassignmentCount} of {reassignmentsMax}
            </strong>
            <span
              className="progress-track"
              aria-label={`${requirement.reassignmentCount} of ${reassignmentsMax} reassignments used`}
            >
              <span style={{ width: `${reassignmentProgress}%` }} />
            </span>
          </div>
        </div>
      </header>

      {/* Balanced Asymmetric Dossier Workspace */}
      <div className="dossier-workspace">
        {/* Main Column: Proposals + Chronological Booking History */}
        <div className="dossier-main-col">
          <section className="data-panel">
            <div className="panel-heading">
              <div>
                <h2>
                  {role === 'PROFESSIONAL'
                    ? 'Your quotation'
                    : 'Submitted proposals'}
                </h2>
                <p className="panel-description">
                  {proposalList.length}{' '}
                  {proposalList.length === 1 ? 'proposal' : 'proposals'} visible
                  {role !== 'PROFESSIONAL'
                    ? ' · Select a professional name to view their portfolio and rating.'
                    : ''}
                </p>
              </div>
              <div className="intro-actions">
                {role !== 'PROFESSIONAL' && proposalList.length > 1 ? (
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    onClick={() => setShowCompareDrawer(true)}
                  >
                    Compare side by side
                  </button>
                ) : null}
              </div>
            </div>
            <ProposalTable
              proposals={proposalList}
              actionLabel={
                hasPriorBooking ? 'Select replacement' : 'Book professional'
              }
              actionDisabledReason={clientSelectDisabledReason}
              busyProposalId={busyProposalId}
              disqualifiedProfessionalIds={disqualifiedProfessionalIds}
              onInspectProfessional={
                role !== 'PROFESSIONAL'
                  ? (proposal) => void handleInspectProfessional(proposal)
                  : undefined
              }
              onSelectProposal={
                role === 'CLIENT' || role === 'ADMIN'
                  ? (proposal) => void handleSelectProposal(proposal)
                  : undefined
              }
              overrideLabel="Override assign"
              onOverrideProposal={
                role === 'ADMIN' && overrideReason.trim()
                  ? (proposal) => void handleAdminOverrideReassign(proposal._id)
                  : undefined
              }
            />
          </section>

          <section className="data-panel">
            <div className="panel-heading">
              <div>
                <h2>Booking &amp; reassignment history</h2>
                <p className="panel-description">
                  Chronological record of initial confirmations, cancellations,
                  and replacements.
                </p>
              </div>
              <span className="result-count">{history.length} records</span>
            </div>
            <BookingHistoryTimeline history={history} />
          </section>
        </div>

        {/* Right Rail: Unified Booking Overview, Cancellation & Role Action Desk */}
        <aside className="dossier-rail">
          <section className="booking-card">
            <div className="section-heading-inline">
              <div>
                <p className="eyebrow">Current engagement</p>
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
                  <span>
                    {activeBooking?.reassignmentNumber
                      ? `Replacement #${activeBooking.reassignmentNumber}`
                      : 'Confirmed professional'}
                  </span>
                  <strong>{requirement.currentlyBookedProfessional}</strong>
                </div>
                <div className="booking-quote">
                  <span>Agreed fee</span>
                  <strong>
                    {formatCurrency(requirement.currentlyBookedQuoteAmount)}
                  </strong>
                </div>
              </div>
            ) : (
              <div className="booking-empty">
                <span className="booking-empty-mark" aria-hidden="true">
                  —
                </span>
                <div>
                  <strong>No active booking</strong>
                  <p>
                    {role === 'PROFESSIONAL'
                      ? requirement.status === 'OPEN'
                        ? 'This event is open for quotations.'
                        : 'No active booking.'
                      : activeProposals.length
                        ? `${activeProposals.length} eligible proposals ready for selection.`
                        : 'No active proposals available yet.'}
                  </p>
                </div>
              </div>
            )}

            {/* Pending Two-Party Cancellation Request */}
            {pendingCancelReq ? (
              <div className="pending-cancel-box">
                <div className="pending-cancel-top">
                  <p className="eyebrow">Cancellation request pending</p>
                  <StatusBadge status={pendingCancelReq.status} />
                </div>
                <p className="pending-cancel-meta">
                  Initiated by <strong>{pendingCancelReq.requestedByName}</strong> (
                  {pendingCancelReq.requestedByRole.toLowerCase()}) · Booking
                  remains active until confirmed.
                </p>
                <p className="history-reason">
                  <strong>Reason</strong>
                  {pendingCancelReq.reason}
                  {pendingCancelReq.explanation
                    ? ` — ${pendingCancelReq.explanation}`
                    : ''}
                </p>

                {canRespondPending ? (
                  <div className="stack-form" style={{ marginTop: 12 }}>
                    <input
                      type="text"
                      placeholder="Optional response note..."
                      value={responseReason}
                      onChange={(e) => setResponseReason(e.target.value)}
                      disabled={submittingAction}
                    />
                    <div className="attention-actions">
                      <button
                        type="button"
                        className="button button-action button-sm"
                        disabled={submittingAction}
                        onClick={() => void handleRespondCancellation('ACCEPT')}
                      >
                        Accept cancellation
                      </button>
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={submittingAction}
                        onClick={() => void handleRespondCancellation('REJECT')}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ) : role !== 'ADMIN' ? (
                  <p className="subtle-text" style={{ marginTop: 10 }}>
                    Awaiting response from the counterparty.
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* Immutable Booking Lineage */}
            {requirement.bookings && requirement.bookings.length > 0 ? (
              <div className="booking-chain-box">
                <p className="eyebrow">Booking lineage</p>
                <ul className="booking-chain-list">
                  {requirement.bookings.map((b) => (
                    <li key={b._id}>
                      <div>
                        <strong>{b.professionalName}</strong>
                        <span>
                          {b.reassignmentNumber === 0
                            ? 'Initial booking'
                            : `Replacement #${b.reassignmentNumber}`}
                        </span>
                      </div>
                      <div className="booking-chain-right">
                        <span>{formatCurrency(b.quoteAmount)}</span>
                        <StatusBadge status={b.status} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <hr className="rail-divider" />

            {/* Integrated Role Action Section */}
            <div className="reassignment-card" style={{ border: 0, padding: 0, boxShadow: 'none' }}>
              <p className="eyebrow">
                {role === 'ADMIN'
                  ? 'Admin governance'
                  : role === 'CLIENT'
                    ? 'Client actions'
                    : 'Professional actions'}
              </p>

              {role === 'CLIENT' ? (
                <>
                  {isWithin24Hours ? (
                    <p className="rule-warning">
                      Within 24 hours of event start: client-initiated bookings,
                      cancellation requests, and reassignments are locked. Raise
                      a dispute for admin review.
                    </p>
                  ) : null}
                  {requirement.status === 'BOOKED' && activeBooking ? (
                    pendingCancelReq ? (
                      <p>
                        A cancellation request is pending. Once accepted, this
                        event reopens so you can choose a replacement.
                      </p>
                    ) : (
                      <>
                        <h3>Request booking cancellation</h3>
                        <p>
                          Sends a cancellation request to{' '}
                          {activeBooking.professionalName}. Your booking stays
                          confirmed until accepted.
                        </p>
                        <form
                          className="stack-form"
                          onSubmit={(e) => void handleRequestCancellation(e)}
                        >
                          <textarea
                            rows={2}
                            required
                            placeholder="Mandatory cancellation reason..."
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            disabled={isWithin24Hours || submittingAction}
                          />
                          <textarea
                            rows={2}
                            placeholder="Additional explanation (optional)"
                            value={cancelExplanation}
                            onChange={(e) =>
                              setCancelExplanation(e.target.value)
                            }
                            disabled={isWithin24Hours || submittingAction}
                          />
                          <button
                            className="button button-danger"
                            type="submit"
                            disabled={
                              isWithin24Hours ||
                              submittingAction ||
                              !cancelReason.trim()
                            }
                          >
                            {submittingAction
                              ? 'Submitting...'
                              : 'Request cancellation'}
                          </button>
                        </form>
                      </>
                    )
                  ) : requirement.status === 'OPEN' ? (
                    <>
                      <h3>
                        {hasPriorBooking
                          ? 'Select replacement professional'
                          : 'Select a professional'}
                      </h3>
                      <p>
                        {hasPriorBooking
                          ? maxReassignmentsReached
                            ? 'Maximum 2 reassignments reached. File a dispute if an admin override is needed.'
                            : `Choose an eligible active proposal (${reassignmentsMax - requirement.reassignmentCount} reassignment${reassignmentsMax - requirement.reassignmentCount === 1 ? '' : 's'} remaining).`
                          : 'Compare proposals in the table or side-by-side drawer to confirm your booking.'}
                      </p>
                    </>
                  ) : (
                    <p>No further booking actions remain for this event.</p>
                  )}
                </>
              ) : role === 'PROFESSIONAL' ? (
                <>
                  {myProProposal && !editingMyProposal ? (
                    myProProposal.status === 'BOOKED' && activeBooking ? (
                      pendingCancelReq ? (
                        <p>
                          Respond to the pending cancellation request above or
                          wait for the client&apos;s decision.
                        </p>
                      ) : (
                        <>
                          <h3>Request booking cancellation</h3>
                          <p>
                            Submit a cancellation request with a mandatory reason.
                            The booking stays active until the client confirms.
                          </p>
                          <form
                            className="stack-form"
                            onSubmit={(e) => void handleRequestCancellation(e)}
                          >
                            <textarea
                              rows={2}
                              required
                              placeholder="Mandatory cancellation reason..."
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              disabled={submittingAction}
                            />
                            <textarea
                              rows={2}
                              placeholder="Optional explanation for client..."
                              value={cancelExplanation}
                              onChange={(e) =>
                                setCancelExplanation(e.target.value)
                              }
                              disabled={submittingAction}
                            />
                            <button
                              className="button button-danger"
                              type="submit"
                              disabled={
                                submittingAction || !cancelReason.trim()
                              }
                            >
                              {submittingAction
                                ? 'Sending...'
                                : 'Request cancellation'}
                            </button>
                          </form>
                        </>
                      )
                    ) : (
                      <>
                        <h3>Quotation: {myProProposal.status.toLowerCase()}</h3>
                        <p>
                          Your submitted quote is{' '}
                          {formatCurrency(myProProposal.quoteAmount)}.
                        </p>
                        {myProProposal.status === 'ACTIVE' &&
                        requirement.status === 'OPEN' ? (
                          <div className="attention-actions">
                            <button
                              type="button"
                              className="button button-secondary button-sm"
                              onClick={() => {
                                setQuoteAmount(String(myProProposal.quoteAmount));
                                setProposalDescription(
                                  myProProposal.description ||
                                    myProProposal.notes ||
                                    '',
                                );
                                setProposalServices(myProProposal.services || []);
                                setProposalAvailability(
                                  myProProposal.availability ||
                                    'Confirmed available',
                                );
                                setEditingMyProposal(true);
                              }}
                            >
                              Edit quotation
                            </button>
                            <button
                              type="button"
                              className="button button-danger button-sm"
                              disabled={submittingAction}
                              onClick={() => void handleWithdrawMyProposal()}
                            >
                              Withdraw
                            </button>
                          </div>
                        ) : null}
                      </>
                    )
                  ) : requirement.status === 'OPEN' ? (
                    <>
                      <h3>
                        {editingMyProposal
                          ? 'Update quotation'
                          : 'Submit quotation'}
                      </h3>
                      <p>
                        Provide your fee, scope, services, and schedule
                        confirmation.
                      </p>
                      <form
                        className="stack-form"
                        onSubmit={(e) => void handleSubmitOrUpdateProposal(e)}
                      >
                        <input
                          type="number"
                          min={1}
                          required
                          placeholder="Quote amount (INR) *"
                          value={quoteAmount}
                          onChange={(e) => setQuoteAmount(e.target.value)}
                          disabled={submittingAction}
                        />
                        <input
                          type="text"
                          required
                          placeholder="Availability confirmation *"
                          value={proposalAvailability}
                          onChange={(e) =>
                            setProposalAvailability(e.target.value)
                          }
                          disabled={submittingAction}
                        />
                        <MultiSelectTags
                          label="Services included"
                          selected={proposalServices}
                          options={
                            metadata?.services ||
                            requirement.requiredServices ||
                            []
                          }
                          placeholder="Select services..."
                          onChange={setProposalServices}
                        />
                        <textarea
                          rows={3}
                          placeholder="Proposal description & inclusions"
                          value={proposalDescription}
                          onChange={(e) =>
                            setProposalDescription(e.target.value)
                          }
                          disabled={submittingAction}
                        />
                        <div className="attention-actions">
                          {editingMyProposal ? (
                            <button
                              type="button"
                              className="button button-secondary"
                              onClick={() => setEditingMyProposal(false)}
                            >
                              Cancel
                            </button>
                          ) : null}
                          <button
                            className="button button-action"
                            type="submit"
                            disabled={submittingAction}
                          >
                            {submittingAction
                              ? 'Saving...'
                              : editingMyProposal
                                ? 'Save quotation'
                                : 'Submit quotation'}
                          </button>
                        </div>
                      </form>
                    </>
                  ) : (
                    <p>This requirement is not accepting new proposals.</p>
                  )}
                </>
              ) : (
                <>
                  <h3>Administrative overrides</h3>
                  <p>
                    Resolve cancellations independently, bypass cutoffs, or
                    force-assign with mandatory audit logging.
                  </p>
                  <div className="stack-form">
                    <textarea
                      rows={2}
                      placeholder="Mandatory audit reason..."
                      value={overrideReason}
                      onChange={(e) => setOverrideReason(e.target.value)}
                      disabled={submittingAction}
                    />
                    {pendingCancelReq ? (
                      <div className="attention-actions">
                        <button
                          type="button"
                          className="button button-danger button-sm"
                          disabled={
                            submittingAction || !overrideReason.trim()
                          }
                          onClick={() =>
                            void handleAdminResolvePending('ACCEPT')
                          }
                        >
                          Override accept cancel
                        </button>
                        <button
                          type="button"
                          className="button button-secondary button-sm"
                          disabled={
                            submittingAction || !overrideReason.trim()
                          }
                          onClick={() =>
                            void handleAdminResolvePending('REJECT')
                          }
                        >
                          Override reject
                        </button>
                      </div>
                    ) : requirement.status === 'BOOKED' ? (
                      <button
                        type="button"
                        className="button button-danger"
                        disabled={submittingAction || !overrideReason.trim()}
                        onClick={() => void handleAdminOverrideCancel()}
                      >
                        Override cancel booking
                      </button>
                    ) : null}
                    {activeProposals.length > 0 &&
                    (requirement.status === 'OPEN' ||
                      requirement.status === 'BOOKED') ? (
                      <div className="override-row">
                        <select
                          aria-label="Select proposal for admin override"
                          value={overrideProposalId}
                          onChange={(e) =>
                            setOverrideProposalId(e.target.value)
                          }
                        >
                          <option value="">Select ACTIVE proposal...</option>
                          {activeProposals.map((p) => (
                            <option key={p._id} value={p._id}>
                              {p.professionalName} (
                              {formatCurrency(p.quoteAmount)})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="button button-action button-sm"
                          disabled={
                            submittingAction ||
                            !overrideReason.trim() ||
                            !overrideProposalId
                          }
                          onClick={() => void handleAdminOverrideReassign()}
                        >
                          Force-book
                        </button>
                      </div>
                    ) : null}
                    <div className="override-row">
                      <select
                        aria-label="Target requirement status"
                        value={overrideStatus}
                        onChange={(e) => setOverrideStatus(e.target.value)}
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="BOOKED">BOOKED</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </select>
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={submittingAction || !overrideReason.trim()}
                        onClick={() => void handleAdminOverrideStatus(false)}
                      >
                        Set status
                      </button>
                    </div>
                    {requirement.reassignmentCount > 0 ? (
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={submittingAction || !overrideReason.trim()}
                        onClick={() => void handleAdminOverrideStatus(true)}
                      >
                        Reset reassignment count (0)
                      </button>
                    ) : null}
                  </div>
                </>
              )}
            </div>
          </section>
        </aside>
      </div>

      {/* Dispute Modal */}
      <EditorialModal
        open={showDisputeModal && canRaiseDispute}
        eyebrow="Dispute filing"
        title="Raise dispute for admin review"
        description={`Regarding ${requirement.title}`}
        onClose={() => setShowDisputeModal(false)}
      >
        <form className="form-grid" onSubmit={(e) => void handleSubmitDispute(e)}>
          <label className="form-field">
            <span>Category</span>
            <select
              value={disputeCategory}
              onChange={(e) =>
                setDisputeCategory(e.target.value as DisputeCategory)
              }
            >
              <option value="LATE_CANCELLATION">Late cancellation</option>
              <option value="NO_SHOW">No show</option>
              <option value="PRICING_DISPUTE">Pricing dispute</option>
              <option value="SERVICE_QUALITY">Service quality</option>
              <option value="POLICY_OVERRIDE">Policy override request</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="form-field">
            <span>Subject *</span>
            <input
              type="text"
              required
              placeholder="Brief summary of the issue"
              value={disputeSubject}
              onChange={(e) => setDisputeSubject(e.target.value)}
            />
          </label>
          <label className="form-field form-field-full">
            <span>Description *</span>
            <textarea
              rows={3}
              required
              placeholder="Provide full context and expected resolution..."
              value={disputeDescription}
              onChange={(e) => setDisputeDescription(e.target.value)}
            />
          </label>
          <div className="form-actions form-field-full">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setShowDisputeModal(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="button button-action"
              disabled={submittingAction}
            >
              {submittingAction ? 'Submitting...' : 'Submit dispute'}
            </button>
          </div>
        </form>
      </EditorialModal>

      {/* Side-by-Side Proposal Comparison Drawer */}
      <ContextDrawer
        open={showCompareDrawer}
        wide
        eyebrow="Proposal comparison"
        title={`Compare proposals · ${requirement.title}`}
        subtitle={`Budget: ${formatCurrency(requirement.budget)} · ${proposalList.length} proposals`}
        onClose={() => setShowCompareDrawer(false)}
      >
        <div className="compare-grid">
          {proposalList.map((proposal) => {
            const disqualified = Boolean(
              proposal.professionalId &&
                disqualifiedProfessionalIds.has(proposal.professionalId),
            );
            const canBook =
              (role === 'CLIENT' || role === 'ADMIN') &&
              proposal.status === 'ACTIVE' &&
              !clientSelectDisabledReason &&
              !disqualified &&
              proposal.professionalProfile?.availability !== 'UNAVAILABLE';

            return (
              <article className="compare-card" key={proposal._id}>
                <div className="compare-card-top">
                  <div>
                    <h3>{proposal.professionalName}</h3>
                    <span className="proposal-id">
                      {proposal.professionalProfile?.headline ||
                        'Event professional'}
                    </span>
                  </div>
                  <StatusBadge status={proposal.status} />
                </div>
                <div className="compare-price">
                  {formatCurrency(proposal.quoteAmount)}
                </div>
                <div className="compare-metrics">
                  <span>
                    {proposal.professionalProfile
                      ? `${proposal.professionalProfile.rating.toFixed(1)} ★`
                      : '4.8 ★'}
                  </span>
                  <span>
                    {proposal.professionalProfile?.completedEventsCount ?? 0}{' '}
                    events
                  </span>
                  <span>
                    {proposal.professionalProfile?.availability || 'AVAILABLE'}
                  </span>
                </div>
                <p className="dispute-description">
                  {proposal.description || proposal.notes || 'No scope notes.'}
                </p>
                {proposal.services && proposal.services.length > 0 ? (
                  <div className="mini-tag-row">
                    {proposal.services.map((s) => (
                      <span className="mini-tag" key={s}>
                        {s}
                      </span>
                    ))}
                  </div>
                ) : null}
                <div className="compare-card-footer">
                  <span className="proposal-id">{proposal.availability}</span>
                  {canBook ? (
                    <button
                      type="button"
                      className="button button-action button-sm"
                      disabled={busyProposalId === proposal._id}
                      onClick={() => void handleSelectProposal(proposal)}
                    >
                      {hasPriorBooking ? 'Select replacement' : 'Book'}
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      </ContextDrawer>

      {/* Professional Public Profile Drawer */}
      <ContextDrawer
        open={Boolean(inspectedPro || loadingProDrawer)}
        eyebrow="Professional profile"
        title={inspectedPro?.name || inspectedProName || 'Professional'}
        subtitle={inspectedPro?.headline || 'Verified Gather professional'}
        onClose={() => {
          setInspectedPro(null);
          setInspectedProName('');
          setLoadingProDrawer(false);
        }}
      >
        {loadingProDrawer && !inspectedPro ? (
          <LoadingState label="Loading professional profile" />
        ) : inspectedPro ? (
          <div className="pro-drawer-content">
            <div className="pro-drawer-stats">
              <div>
                <span>Rating</span>
                <strong>{inspectedPro.rating.toFixed(1)} ★</strong>
              </div>
              <div>
                <span>Completed</span>
                <strong>{inspectedPro.completedEventsCount}</strong>
              </div>
              <div>
                <span>Experience</span>
                <strong>{inspectedPro.yearsExperience || 5} yrs</strong>
              </div>
              <div>
                <span>Availability</span>
                <StatusBadge status={inspectedPro.availability} />
              </div>
            </div>

            {inspectedPro.bio ? (
              <div>
                <p className="eyebrow">Biography</p>
                <p className="dispute-description">{inspectedPro.bio}</p>
              </div>
            ) : null}

            <div>
              <p className="eyebrow">Service categories</p>
              <div className="mini-tag-row">
                {inspectedPro.serviceCategories.map((c) => (
                  <span className="service-pill" key={c}>
                    {c}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <p className="eyebrow">Skills &amp; capabilities</p>
              <div className="mini-tag-row">
                {inspectedPro.skills.map((s) => (
                  <span className="tag-chip" key={s}>
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <p className="eyebrow">Operating locations</p>
              <div className="mini-tag-row">
                {inspectedPro.serviceLocations.map((l) => (
                  <span className="mini-tag" key={l}>
                    {l}
                  </span>
                ))}
              </div>
            </div>

            {inspectedPro.portfolio && inspectedPro.portfolio.length > 0 ? (
              <div>
                <p className="eyebrow">Selected portfolio</p>
                <div className="portfolio-list">
                  {inspectedPro.portfolio.map((item, idx) => (
                    <div className="portfolio-card" key={`${item.title}-${idx}`}>
                      <strong>{item.title}</strong>
                      <span className="proposal-id">
                        {item.category} · {item.city} · {item.year}
                      </span>
                      {item.description ? <p>{item.description}</p> : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </ContextDrawer>
    </div>
  );
}
