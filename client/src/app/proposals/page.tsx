'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import {
  getAllProposals,
  getMyProposals,
  getRequirementMetadata,
  submitProposal,
  updateProposal,
  withdrawProposal,
} from '@/lib/api';
import { formatCurrency, formatDate, getErrorMessage } from '@/lib/format';
import type { Proposal, RequirementMetadata } from '@/types';
import EditorialModal from '@/components/dashboard/EditorialModal';
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from '@/components/dashboard/FeedbackStates';
import { useRole } from '@/components/dashboard/RoleProvider';
import StatusBadge from '@/components/dashboard/StatusBadge';
import { MultiSelectTags } from '@/components/ui/FormControls';

export default function ProposalsPage() {
  const { role, token, account } = useRole();
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [metadata, setMetadata] = useState<RequirementMetadata | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [editingProposal, setEditingProposal] = useState<Proposal | null>(null);
  const [quoteAmount, setQuoteAmount] = useState('');
  const [description, setDescription] = useState('');
  const [services, setServices] = useState<string[]>([]);
  const [availability, setAvailability] = useState('');

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const requestKey = `${role}:${token}:${reloadNonce}`;
  const loading = role !== 'CLIENT' && loadedKey !== requestKey;

  useEffect(() => {
    if (role === 'CLIENT' || !token) {
      return;
    }

    const controller = new AbortController();
    let active = true;

    async function load() {
      try {
        const [data, meta] = await Promise.all([
          role === 'ADMIN'
            ? getAllProposals({ signal: controller.signal, token })
            : getMyProposals({ signal: controller.signal, token }),
          getRequirementMetadata({ signal: controller.signal, token }).catch(
            () => null,
          ),
        ]);
        if (!active) return;
        setProposals(data);
        if (meta) setMetadata(meta);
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
  }, [role, token, requestKey]);

  if (role === 'CLIENT') {
    return (
      <div className="dashboard-page">
        <section className="data-panel">
          <EmptyState
            title="Proposals are curated per event"
            message="Open any of your commissioned requirements from Overview to review incoming quotations side by side and confirm professionals."
          />
        </section>
      </div>
    );
  }

  function openEdit(proposal: Proposal) {
    setEditingProposal(proposal);
    setQuoteAmount(String(proposal.quoteAmount));
    setDescription(proposal.description || proposal.notes || '');
    setServices(proposal.services || []);
    setAvailability(proposal.availability || 'Confirmed available');
    setActionError(null);
  }

  async function handleSaveEdit(event: FormEvent) {
    event.preventDefault();
    if (!editingProposal) return;
    setActionError(null);
    setActionSuccess(null);
    setSubmitting(true);
    try {
      await updateProposal(
        editingProposal._id,
        {
          quoteAmount: Number(quoteAmount),
          description,
          services,
          availability,
        },
        { token },
      );
      setEditingProposal(null);
      setActionSuccess('Proposal updated.');
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleWithdraw(proposalId: string) {
    setActionError(null);
    setActionSuccess(null);
    setSubmitting(true);
    try {
      await withdrawProposal(
        proposalId,
        'Withdrawn by professional prior to selection',
        { token },
      );
      setActionSuccess('ACTIVE proposal withdrawn.');
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  void submitProposal;

  return (
    <div className="dashboard-page">
      <section className="page-intro">
        <div>
          <p className="eyebrow">
            {role === 'ADMIN' ? 'Administration' : 'Professional desk'}
          </p>
          <h2>{role === 'ADMIN' ? 'All submitted quotations' : 'My quotations'}</h2>
          <p className="page-description">
            {role === 'ADMIN'
              ? 'Complete ledger of every professional quotation and booking state across the platform.'
              : `Managing proposals for ${account.name}. Edit or withdraw ACTIVE proposals, or manage BOOKED cancellations via the Bookings desk.`}
          </p>
        </div>
        <div className="intro-actions">
          <Link className="button button-secondary" href="/workspace">
            Browse matched events
          </Link>
          <Link className="button button-action" href="/bookings">
            Bookings &amp; cancellations
          </Link>
        </div>
      </section>

      {actionSuccess ? (
        <div className="banner banner-success" role="status">
          <span>{actionSuccess}</span>
        </div>
      ) : null}
      {actionError ? (
        <div className="banner banner-error" role="alert">
          <span>{actionError}</span>
        </div>
      ) : null}

      <EditorialModal
        open={Boolean(editingProposal)}
        eyebrow="MANAGE ACTIVE PROPOSAL"
        title={`Edit quotation · ${editingProposal?.requirement?.title || ''}`}
        description="Update your fee, services offered, or schedule availability while this requirement remains open."
        onClose={() => setEditingProposal(null)}
      >
        <form className="form-grid" onSubmit={(e) => void handleSaveEdit(e)}>
          <label className="form-field">
            <span>Quote amount (INR) *</span>
            <input
              type="number"
              min={1}
              required
              value={quoteAmount}
              onChange={(e) => setQuoteAmount(e.target.value)}
            />
          </label>
          <label className="form-field">
            <span>Availability *</span>
            <input
              type="text"
              required
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
            />
          </label>
          <MultiSelectTags
            label="Services included"
            selected={services}
            options={metadata?.services || []}
            onChange={setServices}
          />
          <label className="form-field form-field-full">
            <span>Proposal description</span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <div className="form-actions form-field-full">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setEditingProposal(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="button button-action"
              disabled={submitting}
            >
              {submitting ? 'Saving...' : 'Save quotation'}
            </button>
          </div>
        </form>
      </EditorialModal>

      <section className="data-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Quotation ledger</p>
            <h2>{role === 'ADMIN' ? 'Platform proposals' : 'Submitted proposals'}</h2>
          </div>
          {!loading && !error ? (
            <span className="result-count">{proposals.length} records</span>
          ) : null}
        </div>

        {loading ? (
          <TableSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={() => setReloadNonce((n) => n + 1)} />
        ) : proposals.length === 0 ? (
          <EmptyState
            title="No proposals found"
            message="Explore matched open requirements on Overview to submit your first quotation."
          />
        ) : (
          <div className="table-scroll">
            <table className="requirements-table">
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  {role === 'ADMIN' ? <th scope="col">Professional</th> : null}
                  <th scope="col">City</th>
                  <th scope="col">Event date</th>
                  <th scope="col">Quote</th>
                  <th scope="col">Status</th>
                  <th scope="col">Scope / Notes</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {proposals.map((proposal) => (
                  <tr key={proposal._id}>
                    <td>
                      {proposal.requirement ? (
                        <Link
                          className="event-title-link"
                          href={`/requirements/${encodeURIComponent(proposal.requirement._id)}`}
                        >
                          {proposal.requirement.title}
                        </Link>
                      ) : (
                        'Unknown requirement'
                      )}
                    </td>
                    {role === 'ADMIN' ? <td>{proposal.professionalName}</td> : null}
                    <td>{proposal.requirement?.city || '—'}</td>
                    <td className="date-cell">
                      {proposal.requirement?.eventStartTime
                        ? formatDate(proposal.requirement.eventStartTime)
                        : '—'}
                    </td>
                    <td className="amount-cell">
                      {formatCurrency(proposal.quoteAmount)}
                    </td>
                    <td>
                      <StatusBadge status={proposal.status} />
                    </td>
                    <td className="proposal-notes-cell">
                      {proposal.cancellationReason ? (
                        <span className="cancellation-note">
                          Cancelled: {proposal.cancellationReason}
                        </span>
                      ) : (
                        proposal.description ||
                        proposal.notes || <span className="subtle-text">—</span>
                      )}
                    </td>
                    <td className="proposal-action-cell">
                      {role === 'PROFESSIONAL' &&
                      proposal.status === 'ACTIVE' &&
                      proposal.requirement?.status === 'OPEN' ? (
                        <>
                          <button
                            type="button"
                            className="button button-secondary button-sm"
                            onClick={() => openEdit(proposal)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="button button-danger button-sm"
                            disabled={submitting}
                            onClick={() => void handleWithdraw(proposal._id)}
                          >
                            Withdraw
                          </button>
                        </>
                      ) : proposal.status === 'BOOKED' ? (
                        <Link className="table-action" href="/bookings">
                          Manage booking →
                        </Link>
                      ) : proposal.requirement ? (
                        <Link
                          className="table-action"
                          href={`/requirements/${encodeURIComponent(proposal.requirement._id)}`}
                        >
                          Inspect →
                        </Link>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
