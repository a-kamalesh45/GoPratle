'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import {
  createDispute,
  getDisputes,
  getRequirements,
  handleDispute,
} from '@/lib/api';
import { formatDateTime, getErrorMessage } from '@/lib/format';
import type { Dispute, DisputeCategory, Requirement } from '@/types';
import EditorialModal from '@/components/dashboard/EditorialModal';
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from '@/components/dashboard/FeedbackStates';
import { useRole } from '@/components/dashboard/RoleProvider';
import StatusBadge from '@/components/dashboard/StatusBadge';

export default function DisputesPage() {
  const { role, token } = useRole();
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [requirementId, setRequirementId] = useState('');
  const [category, setCategory] = useState<DisputeCategory>('LATE_CANCELLATION');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [resolutionNotesById, setResolutionNotesById] = useState<Record<string, string>>({});
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const requestKey = `${token}:${reloadNonce}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    let active = true;

    async function load() {
      try {
        const [disputeData, reqData] = await Promise.all([
          getDisputes({ signal: controller.signal, token }),
          getRequirements({}, { signal: controller.signal, token }),
        ]);
        if (!active) return;
        setDisputes(disputeData);
        setRequirements(reqData);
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
  }, [token, requestKey]);

  async function handleCreateDispute(event: FormEvent) {
    event.preventDefault();
    setActionError(null);
    setActionMessage(null);
    setSubmitting(true);
    try {
      await createDispute(
        { requirementId, category, subject, description },
        { token },
      );
      setRequirementId('');
      setSubject('');
      setDescription('');
      setShowForm(false);
      setActionMessage('Dispute submitted for review.');
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateDispute(
    disputeId: string,
    status: 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED',
  ) {
    setActionError(null);
    setActionMessage(null);
    setSubmitting(true);
    try {
      const notes = resolutionNotesById[disputeId] || '';
      await handleDispute(
        disputeId,
        {
          status,
          resolutionNotes:
            notes || (status === 'UNDER_REVIEW' ? 'Marked under admin review' : ''),
        },
        { token },
      );
      setActionMessage(`Dispute updated to ${status}.`);
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="dashboard-page">
      <section className="page-intro">
        <div>
          <p className="eyebrow">Resolution desk</p>
          <h2>Disputes &amp; policy escalations</h2>
          <p className="page-description">
            {role === 'ADMIN'
              ? 'Adjudicate disputes raised by clients and professionals. Every decision is permanently recorded in the audit log.'
              : 'File a dispute for late cancellations, fee disagreements, or administrative override requests.'}
          </p>
        </div>
        <button
          type="button"
          className="button button-action"
          onClick={() => setShowForm(true)}
        >
          + Raise dispute
        </button>
      </section>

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

      <EditorialModal
        open={showForm}
        eyebrow="NEW DISPUTE"
        title="Submit a dispute"
        description="Escalate an operational, cancellation, or pricing issue to Gather Administration."
        onClose={() => setShowForm(false)}
      >
        <form className="form-grid" onSubmit={(e) => void handleCreateDispute(e)}>
          <label className="form-field">
            <span>Requirement *</span>
            <select
              required
              value={requirementId}
              onChange={(e) => setRequirementId(e.target.value)}
            >
              <option value="">Select requirement...</option>
              {requirements.map((req) => (
                <option key={req._id} value={req._id}>
                  {req.title} ({req.city})
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span>Category</span>
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as DisputeCategory)
              }
            >
              <option value="LATE_CANCELLATION">Late cancellation</option>
              <option value="NO_SHOW">No show</option>
              <option value="PRICING_DISPUTE">Pricing dispute</option>
              <option value="SERVICE_QUALITY">Service quality</option>
              <option value="POLICY_OVERRIDE">Policy override</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label className="form-field form-field-full">
            <span>Subject *</span>
            <input
              type="text"
              required
              placeholder="Summary of dispute"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </label>
          <label className="form-field form-field-full">
            <span>Description *</span>
            <textarea
              rows={3}
              required
              placeholder="Detailed context and expected resolution..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <div className="form-actions form-field-full">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setShowForm(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="button button-action"
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : 'Submit dispute'}
            </button>
          </div>
        </form>
      </EditorialModal>

      <section className="data-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Case dossiers</p>
            <h2>{role === 'ADMIN' ? 'All platform disputes' : 'Your disputes'}</h2>
          </div>
          {!loading && !error ? (
            <span className="result-count">{disputes.length} cases</span>
          ) : null}
        </div>

        {loading ? (
          <TableSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={() => setReloadNonce((n) => n + 1)} />
        ) : disputes.length === 0 ? (
          <EmptyState
            title="No disputes filed"
            message="Any disputes raised on your events or quotations will appear here."
          />
        ) : (
          <div className="disputes-list">
            {disputes.map((dispute) => (
              <article className="dispute-card" key={dispute._id}>
                <div className="dispute-card-header">
                  <div>
                    <p className="eyebrow">
                      {dispute.category.replace('_', ' ')} · Filed by{' '}
                      {dispute.raisedByName} ({dispute.raisedByRole})
                    </p>
                    <h3>{dispute.subject}</h3>
                    {dispute.requirementId ? (
                      <Link
                        className="event-title-link"
                        href={`/requirements/${encodeURIComponent(dispute.requirementId._id)}`}
                      >
                        {dispute.requirementId.title} ({dispute.requirementId.city})
                      </Link>
                    ) : null}
                  </div>
                  <StatusBadge status={dispute.status} />
                </div>

                <p className="dispute-description">{dispute.description}</p>
                <div className="history-meta">
                  <span>Opened {formatDateTime(dispute.createdAt)}</span>
                  {dispute.handledByName ? (
                    <span>Handled by {dispute.handledByName}</span>
                  ) : null}
                </div>

                {dispute.resolutionNotes ? (
                  <p className="history-reason dispute-resolution">
                    <strong>Administrator resolution</strong>
                    {dispute.resolutionNotes}
                  </p>
                ) : null}

                {role === 'ADMIN' &&
                dispute.status !== 'RESOLVED' &&
                dispute.status !== 'DISMISSED' ? (
                  <div className="admin-inline-actions">
                    <input
                      type="text"
                      placeholder="Mandatory resolution notes..."
                      value={resolutionNotesById[dispute._id] || ''}
                      onChange={(e) =>
                        setResolutionNotesById((prev) => ({
                          ...prev,
                          [dispute._id]: e.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className="button button-secondary button-sm"
                      disabled={submitting}
                      onClick={() =>
                        void handleUpdateDispute(dispute._id, 'UNDER_REVIEW')
                      }
                    >
                      Under review
                    </button>
                    <button
                      type="button"
                      className="button button-action button-sm"
                      disabled={
                        submitting || !(resolutionNotesById[dispute._id] || '').trim()
                      }
                      onClick={() =>
                        void handleUpdateDispute(dispute._id, 'RESOLVED')
                      }
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      className="button button-danger button-sm"
                      disabled={
                        submitting || !(resolutionNotesById[dispute._id] || '').trim()
                      }
                      onClick={() =>
                        void handleUpdateDispute(dispute._id, 'DISMISSED')
                      }
                    >
                      Dismiss
                    </button>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
