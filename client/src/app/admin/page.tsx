'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import {
  adminResolveCancellationRequest,
  getAdminAnalytics,
  getAdminAuditLogs,
  getAdminCancellations,
  getAdminUsers,
  getCancellationRequests,
  reviewCancellation,
  updateAdminUserStatus,
} from '@/lib/api';
import { formatCurrency, formatDateTime, getErrorMessage } from '@/lib/format';
import type {
  AdminAnalytics,
  AdminAuditLog,
  AdminUserRecord,
  CancellationRecord,
  CancellationRequest,
} from '@/types';
import AdminAnalyticsView from '@/components/admin/AdminAnalyticsView';
import EditorialModal from '@/components/dashboard/EditorialModal';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/dashboard/FeedbackStates';
import { useRole } from '@/components/dashboard/RoleProvider';
import StatusBadge from '@/components/dashboard/StatusBadge';

type AdminTab = 'analytics' | 'users' | 'cancellations' | 'audit';

export default function AdminConsolePage() {
  const { role, token } = useRole();
  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [cancellations, setCancellations] = useState<CancellationRecord[]>([]);
  const [cancelRequests, setCancelRequests] = useState<CancellationRequest[]>(
    [],
  );
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [resolveNotesById, setResolveNotesById] = useState<
    Record<string, string>
  >({});
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [statusModalUser, setStatusModalUser] =
    useState<AdminUserRecord | null>(null);
  const [statusReason, setStatusReason] = useState('');

  const [auditFilter, setAuditFilter] = useState('');

  const requestKey = `${role}:${token}:${reloadNonce}`;
  const loading = role === 'ADMIN' && loadedKey !== requestKey;

  useEffect(() => {
    if (role !== 'ADMIN' || !token) {
      return;
    }

    const controller = new AbortController();
    let active = true;

    async function load() {
      try {
        const [
          analyticsData,
          usersData,
          cancellationData,
          cancelRequestsData,
          auditData,
        ] = await Promise.all([
          getAdminAnalytics({ signal: controller.signal, token }),
          getAdminUsers({}, { signal: controller.signal, token }),
          getAdminCancellations({ signal: controller.signal, token }),
          getCancellationRequests({}, { signal: controller.signal, token }),
          getAdminAuditLogs({ signal: controller.signal, token }),
        ]);
        if (!active) return;
        setAnalytics(analyticsData);
        setUsers(usersData);
        setCancellations(cancellationData);
        setCancelRequests(cancelRequestsData);
        setAuditLogs(auditData);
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

  if (role !== 'ADMIN') {
    return (
      <div className="dashboard-page">
        <section className="data-panel">
          <EmptyState
            title="Administrator access required"
            message="Sign in with an Administrator account to access platform analytics, user governance, cancellation overrides, and audit trails."
          />
        </section>
      </div>
    );
  }

  async function handleReview(
    historyId: string,
    reviewStatus: 'REVIEWED' | 'FLAGGED' | 'DISPUTED',
  ) {
    setActionError(null);
    setActionMessage(null);
    setSubmitting(true);
    try {
      const reviewNotes = notesById[historyId] || '';
      await reviewCancellation(
        historyId,
        { reviewStatus, reviewNotes },
        { token },
      );
      setActionMessage(`Cancellation marked ${reviewStatus} and logged.`);
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOverrideCancelRequest(
    requestId: string,
    decision: 'ACCEPT' | 'REJECT',
  ) {
    setActionError(null);
    setActionMessage(null);
    setSubmitting(true);
    try {
      const reason = resolveNotesById[requestId] || '';
      await adminResolveCancellationRequest(
        requestId,
        { decision, reason },
        { token },
      );
      setActionMessage(
        `Administrative override (${decision}) completed and logged.`,
      );
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleUserStatus(event: FormEvent) {
    event.preventDefault();
    if (!statusModalUser) return;
    setActionError(null);
    setActionMessage(null);
    setSubmitting(true);
    const nextStatus =
      statusModalUser.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await updateAdminUserStatus(
        statusModalUser.userId,
        { accountStatus: nextStatus, reason: statusReason },
        { token },
      );
      setStatusModalUser(null);
      setStatusReason('');
      setActionMessage(
        `${statusModalUser.name} account updated to ${nextStatus}.`,
      );
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setActionError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const pendingRequests = cancelRequests.filter((r) => r.status === 'PENDING');
  const filteredLogs = auditFilter
    ? auditLogs.filter((l) => l.action === auditFilter)
    : auditLogs;

  return (
    <div className="dashboard-page">
      <section className="page-intro">
        <div>
          <p className="eyebrow">Governance</p>
          <h2>Platform administration</h2>
          <p className="page-description">
            Monitor platform health, manage user accounts, override pending
            cancellations with mandatory audit reasons, and investigate immutable
            logs.
          </p>
        </div>
        <div className="tab-switcher" role="tablist" aria-label="Admin sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'analytics'}
            className={`tab-pill${activeTab === 'analytics' ? ' tab-pill-active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            Analytics
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'users'}
            className={`tab-pill${activeTab === 'users' ? ' tab-pill-active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            Users ({users.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'cancellations'}
            className={`tab-pill${activeTab === 'cancellations' ? ' tab-pill-active' : ''}`}
            onClick={() => setActiveTab('cancellations')}
          >
            Cancellations ({pendingRequests.length} pending)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'audit'}
            className={`tab-pill${activeTab === 'audit' ? ' tab-pill-active' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            Audit logs ({auditLogs.length})
          </button>
        </div>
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

      {loading ? (
        <LoadingState label="Loading platform governance data" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => setReloadNonce((n) => n + 1)} />
      ) : activeTab === 'analytics' && analytics ? (
        <AdminAnalyticsView analytics={analytics} />
      ) : activeTab === 'users' ? (
        <section className="data-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Account directory</p>
              <h2>Clients, professionals &amp; administrators</h2>
            </div>
            <span className="result-count">{users.length} accounts</span>
          </div>
          <div className="table-scroll">
            <table className="requirements-table">
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Role</th>
                  <th scope="col">City</th>
                  <th scope="col">Activity</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.userId}>
                    <td>
                      <span className="professional-name">{u.name}</span>
                      <span className="proposal-id">{u.email}</span>
                    </td>
                    <td>{u.role}</td>
                    <td>{u.city || '—'}</td>
                    <td>
                      {u.role === 'CLIENT'
                        ? `${u.metrics.requirementsCreated} events · ${u.metrics.activeBookings} booked`
                        : u.role === 'PROFESSIONAL'
                          ? `${u.metrics.proposalsSubmitted} quotes · ${u.metrics.activeBookings} booked`
                          : 'Platform admin'}
                    </td>
                    <td>
                      <StatusBadge status={u.accountStatus} />
                    </td>
                    <td>
                      {u.role !== 'ADMIN' ? (
                        <button
                          type="button"
                          className={`button button-sm ${
                            u.accountStatus === 'ACTIVE'
                              ? 'button-danger'
                              : 'button-action'
                          }`}
                          onClick={() => {
                            setStatusModalUser(u);
                            setStatusReason('');
                          }}
                        >
                          {u.accountStatus === 'ACTIVE' ? 'Suspend' : 'Activate'}
                        </button>
                      ) : (
                        <span className="subtle-text">Protected</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : activeTab === 'cancellations' ? (
        <div className="analytics-stack">
          <section className="data-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Pending two-party requests</p>
                <h2>Admin override resolution</h2>
                <p className="panel-description">
                  Resolve pending cancellation requests independently without
                  waiting for counterparty acceptance.
                </p>
              </div>
              <span className="result-count">
                {pendingRequests.length} pending
              </span>
            </div>

            {pendingRequests.length === 0 ? (
              <EmptyState
                title="No pending cancellation requests"
                message="All two-party cancellation requests have been resolved."
              />
            ) : (
              <div className="disputes-list">
                {pendingRequests.map((reqItem) => (
                  <article className="dispute-card" key={reqItem._id}>
                    <div className="dispute-card-header">
                      <div>
                        <p className="eyebrow">
                          Requested by {reqItem.requestedByName} (
                          {reqItem.requestedByRole})
                        </p>
                        <h3>
                          {reqItem.requirement?.title || 'Booked event'} ·{' '}
                          {reqItem.booking?.professionalName || ''}
                        </h3>
                        {reqItem.requirement ? (
                          <Link
                            className="event-title-link"
                            href={`/requirements/${encodeURIComponent(reqItem.requirement._id)}`}
                          >
                            Inspect event dossier →
                          </Link>
                        ) : null}
                      </div>
                      <StatusBadge status={reqItem.status} />
                    </div>
                    <p className="history-reason">
                      <strong>Submitted reason</strong>
                      {reqItem.reason}
                    </p>
                    <div className="admin-inline-actions">
                      <input
                        type="text"
                        placeholder="Mandatory admin override reason..."
                        value={resolveNotesById[reqItem._id] || ''}
                        onChange={(e) =>
                          setResolveNotesById((prev) => ({
                            ...prev,
                            [reqItem._id]: e.target.value,
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="button button-danger button-sm"
                        disabled={
                          submitting ||
                          !(resolveNotesById[reqItem._id] || '').trim()
                        }
                        onClick={() =>
                          void handleOverrideCancelRequest(reqItem._id, 'ACCEPT')
                        }
                      >
                        Override accept cancel
                      </button>
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={
                          submitting ||
                          !(resolveNotesById[reqItem._id] || '').trim()
                        }
                        onClick={() =>
                          void handleOverrideCancelRequest(reqItem._id, 'REJECT')
                        }
                      >
                        Override reject
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="data-panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">Historical reviews</p>
                <h2>Audit completed cancellations &amp; replacements</h2>
              </div>
              <span className="result-count">{cancellations.length} records</span>
            </div>
            {cancellations.length === 0 ? (
              <EmptyState
                title="No cancellations recorded"
                message="Cancelled bookings and direct replacements will appear here."
              />
            ) : (
              <div className="disputes-list">
                {cancellations.map((item) => (
                  <article className="dispute-card" key={item._id}>
                    <div className="dispute-card-header">
                      <div>
                        <p className="eyebrow">
                          {item.action} ·{' '}
                          {item.performedByName || item.performedBy || 'User'} (
                          {item.performedByRole || 'USER'})
                          {item.lateCancellation ? ' · LATE (<24H)' : ''}
                          {item.isOverride ? ' · ADMIN OVERRIDE' : ''}
                        </p>
                        <h3>
                          {item.professionalName} (
                          {formatCurrency(item.quoteAmount)})
                        </h3>
                        {item.requirement?._id ? (
                          <Link
                            className="event-title-link"
                            href={`/requirements/${encodeURIComponent(item.requirement._id)}`}
                          >
                            {item.requirement.title} · {item.requirement.city}
                          </Link>
                        ) : null}
                      </div>
                      {item.review ? (
                        <StatusBadge status={item.review.reviewStatus} />
                      ) : (
                        <StatusBadge status={item.action} />
                      )}
                    </div>
                    <p className="history-reason">
                      <strong>Submitted reason</strong>
                      {item.reason}
                    </p>
                    <div className="history-meta">
                      <span>Recorded {formatDateTime(item.createdAt)}</span>
                      {item.review ? (
                        <span>
                          Reviewed by {item.review.reviewedByName}:{' '}
                          {item.review.reviewNotes}
                        </span>
                      ) : null}
                    </div>
                    <div className="admin-inline-actions">
                      <input
                        type="text"
                        placeholder="Administrator review notes (mandatory)..."
                        value={notesById[item._id] || ''}
                        onChange={(e) =>
                          setNotesById((prev) => ({
                            ...prev,
                            [item._id]: e.target.value,
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="button button-action button-sm"
                        disabled={
                          submitting || !(notesById[item._id] || '').trim()
                        }
                        onClick={() => void handleReview(item._id, 'REVIEWED')}
                      >
                        Mark reviewed
                      </button>
                      <button
                        type="button"
                        className="button button-danger button-sm"
                        disabled={
                          submitting || !(notesById[item._id] || '').trim()
                        }
                        onClick={() => void handleReview(item._id, 'FLAGGED')}
                      >
                        Flag
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : (
        <section className="data-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">Immutable log</p>
              <h2>Platform audit trail</h2>
            </div>
            <div className="intro-actions">
              <select
                aria-label="Filter audit action"
                className="audit-select"
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
              >
                <option value="">All actions</option>
                {[...new Set(auditLogs.map((l) => l.action))].map((act) => (
                  <option key={act} value={act}>
                    {act}
                  </option>
                ))}
              </select>
              <span className="result-count">{filteredLogs.length} entries</span>
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <EmptyState
              title="No audit entries yet"
              message="Booking actions, overrides, dispute resolutions, and user updates are permanently logged here."
            />
          ) : (
            <div className="table-scroll">
              <table className="requirements-table">
                <thead>
                  <tr>
                    <th scope="col">Timestamp</th>
                    <th scope="col">Actor</th>
                    <th scope="col">Action</th>
                    <th scope="col">Requirement</th>
                    <th scope="col">Audit reason</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log) => (
                    <tr key={log._id}>
                      <td className="date-cell">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td>
                        <div>{log.actorName || log.adminName}</div>
                        <div className="proposal-id">
                          {log.actorRole || 'ADMIN'}
                        </div>
                      </td>
                      <td>{log.action}</td>
                      <td>
                        {log.requirementId ? (
                          <Link
                            className="event-title-link"
                            href={`/requirements/${encodeURIComponent(log.requirementId._id)}`}
                          >
                            {log.requirementId.title}
                          </Link>
                        ) : (
                          log.entityType || '—'
                        )}
                      </td>
                      <td className="proposal-notes-cell">{log.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* User Status Modal */}
      <EditorialModal
        open={Boolean(statusModalUser)}
        eyebrow="USER GOVERNANCE"
        title={
          statusModalUser?.accountStatus === 'ACTIVE'
            ? `Suspend ${statusModalUser?.name}`
            : `Reactivate ${statusModalUser?.name}`
        }
        description="Every account status change requires a mandatory reason and is permanently audited."
        onClose={() => setStatusModalUser(null)}
      >
        <form
          className="form-grid"
          onSubmit={(e) => void handleToggleUserStatus(e)}
        >
          <label className="form-field form-field-full">
            <span>Mandatory audit reason *</span>
            <textarea
              rows={2}
              required
              placeholder="Explain the policy or verification reason..."
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
            />
          </label>
          <div className="form-actions form-field-full">
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setStatusModalUser(null)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="button button-danger"
              disabled={submitting || !statusReason.trim()}
            >
              {submitting ? 'Updating...' : 'Confirm status change'}
            </button>
          </div>
        </form>
      </EditorialModal>
    </div>
  );
}
