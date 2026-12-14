'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  getAdminAnalytics,
  getBookings,
  getCancellationRequests,
  getMyProposals,
  getRequirements,
  respondToCancellationRequest,
} from '@/lib/api';
import { formatCurrency, formatDate, getErrorMessage } from '@/lib/format';
import type {
  AdminAnalytics,
  Booking,
  CancellationRequest,
  Proposal,
  Requirement,
  RequirementStatus,
} from '@/types';
import AdminAnalyticsView from '@/components/admin/AdminAnalyticsView';
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from './FeedbackStates';
import MetricCard from './MetricCard';
import RequirementFormModal from './RequirementFormModal';
import { useRole } from './RoleProvider';
import StatusBadge from './StatusBadge';

export default function RequirementsDashboard() {
  const { role, token, account, professionalProfile } = useRole();

  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [myProposals, setMyProposals] = useState<Proposal[]>([]);
  const [cancellationRequests, setCancellationRequests] = useState<
    CancellationRequest[]
  >([]);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);

  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<'' | RequirementStatus>('');

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingRequirement, setEditingRequirement] =
    useState<Requirement | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);

  const requestKey = `${role}:${token}:${reloadNonce}`;
  const loading = loadedKey !== requestKey;

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    let active = true;

    async function load() {
      try {
        const reqsPromise = getRequirements(
          {},
          { signal: controller.signal, token },
        );
        const cancelsPromise = getCancellationRequests(
          {},
          { signal: controller.signal, token },
        );
        const bookingsPromise = getBookings(
          {},
          { signal: controller.signal, token },
        );
        const proProposalsPromise =
          role === 'PROFESSIONAL'
            ? getMyProposals({ signal: controller.signal, token })
            : Promise.resolve([] as Proposal[]);
        const analyticsPromise =
          role === 'ADMIN'
            ? getAdminAnalytics({ signal: controller.signal, token })
            : Promise.resolve(null);

        const [reqData, cancelData, bookingData, proposalData, analyticsData] =
          await Promise.all([
            reqsPromise,
            cancelsPromise,
            bookingsPromise,
            proProposalsPromise,
            analyticsPromise,
          ]);

        if (!active) return;
        setRequirements(reqData);
        setCancellationRequests(cancelData);
        setBookings(bookingData);
        setMyProposals(proposalData);
        setAnalytics(analyticsData);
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

  const cities = useMemo(
    () => [...new Set(requirements.map((r) => r.city))].sort(),
    [requirements],
  );
  const categories = useMemo(
    () => [...new Set(requirements.map((r) => r.category))].sort(),
    [requirements],
  );
  const visibleRequirements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requirements.filter((req) => {
      return (
        (!q ||
          req.title.toLowerCase().includes(q) ||
          (req.tags || []).some((t) => t.toLowerCase().includes(q))) &&
        (!city || req.city === city) &&
        (!category || req.category === category) &&
        (!status || req.status === status)
      );
    });
  }, [requirements, search, city, category, status]);

  const incomingPendingCancellations = useMemo(() => {
    if (role === 'ADMIN') {
      return cancellationRequests.filter((cr) => cr.status === 'PENDING');
    }
    return cancellationRequests.filter(
      (cr) => cr.status === 'PENDING' && cr.requestedBy !== account.id,
    );
  }, [cancellationRequests, role, account.id]);

  async function handleQuickCancellationResponse(
    requestId: string,
    decision: 'ACCEPT' | 'REJECT',
  ) {
    setBannerError(null);
    setBannerSuccess(null);
    setBusyRequestId(requestId);
    try {
      await respondToCancellationRequest(
        requestId,
        { decision },
        { token },
      );
      setBannerSuccess(
        decision === 'ACCEPT'
          ? 'Cancellation accepted. Booking cancelled and event reopened for replacement.'
          : 'Cancellation request rejected. Booking remains active.',
      );
      setReloadNonce((n) => n + 1);
    } catch (err) {
      setBannerError(getErrorMessage(err));
    } finally {
      setBusyRequestId(null);
    }
  }

  function resetFilters() {
    setSearch('');
    setCity('');
    setCategory('');
    setStatus('');
  }

  const bookedCount = requirements.filter((r) => r.status === 'BOOKED').length;
  const activeProposalCount = requirements.reduce(
    (sum, r) => sum + r.remainingActiveProposalCount,
    0,
  );
  const reassignmentCount = requirements.reduce(
    (sum, r) => sum + r.reassignmentCount,
    0,
  );

  return (
    <div className="dashboard-page">
      <section className="page-intro">
        <div>
          <p className="eyebrow">
            {role === 'CLIENT'
              ? 'Client studio'
              : role === 'PROFESSIONAL'
                ? 'Professional desk'
                : 'Platform governance'}
          </p>
          <h2>
            {role === 'CLIENT'
              ? 'Commissioned events & bookings'
              : role === 'PROFESSIONAL'
                ? 'Curated event opportunities'
                : 'Platform operations & analytics'}
          </h2>
          <p className="page-description">
            {role === 'CLIENT'
              ? `Organising workspace for ${account.name}. Create structured briefs, compare quotations, and manage two-party cancellations.`
              : role === 'PROFESSIONAL'
                ? `Matched opportunities for ${account.name} based on your service categories, skills, and operating cities.`
                : 'Real-time platform metrics, conversion rates, user management, and pending operational escalations.'}
          </p>
        </div>
        <div className="intro-actions">
          {role === 'CLIENT' || role === 'ADMIN' ? (
            <button
              type="button"
              className="button button-action"
              onClick={() => {
                setEditingRequirement(null);
                setShowFormModal(true);
              }}
            >
              + Commission event
            </button>
          ) : (
            <Link className="button button-action" href="/profile">
              Update skills &amp; cities
            </Link>
          )}
          {role === 'ADMIN' ? (
            <Link className="button button-secondary" href="/admin">
              Admin console
            </Link>
          ) : (
            <Link className="button button-secondary" href="/bookings">
              Bookings ({bookings.length})
            </Link>
          )}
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

      <RequirementFormModal
        open={showFormModal}
        token={token}
        initialRequirement={editingRequirement}
        onClose={() => {
          setShowFormModal(false);
          setEditingRequirement(null);
        }}
        onSaved={(saved, mode) => {
          setBannerSuccess(
            mode === 'edit'
              ? `Updated "${saved.title}".`
              : `Published "${saved.title}" for matching professionals.`,
          );
          setReloadNonce((n) => n + 1);
        }}
      />

      {role !== 'ADMIN' && incomingPendingCancellations.length > 0 ? (
        <section className="attention-strip" aria-label="Pending cancellation requests">
          <div className="attention-header">
            <div>
              <p className="eyebrow">Action required</p>
              <h3>
                {incomingPendingCancellations.length} cancellation request
                {incomingPendingCancellations.length === 1 ? '' : 's'} awaiting
                your response
              </h3>
            </div>
            <Link className="text-button" href="/bookings">
              Manage all bookings →
            </Link>
          </div>
          <div className="attention-list">
            {incomingPendingCancellations.map((cr) => (
              <div className="attention-item" key={cr._id}>
                <div>
                  <strong>
                    {cr.requirement?.title || 'Booked engagement'}
                  </strong>
                  <p>
                    Requested by {cr.requestedByName} ({cr.requestedByRole.toLowerCase()}):{' '}
                    “{cr.reason}”
                  </p>
                </div>
                <div className="attention-actions">
                  <button
                    type="button"
                    className="button button-action button-sm"
                    disabled={busyRequestId === cr._id}
                    onClick={() =>
                      void handleQuickCancellationResponse(cr._id, 'ACCEPT')
                    }
                  >
                    Accept cancel
                  </button>
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    disabled={busyRequestId === cr._id}
                    onClick={() =>
                      void handleQuickCancellationResponse(cr._id, 'REJECT')
                    }
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {role === 'ADMIN' && analytics ? (
        <AdminAnalyticsView analytics={analytics} />
      ) : role === 'PROFESSIONAL' ? (
        <>
          <section className="editorial-ledger" aria-label="Professional metrics">
            <MetricCard
              label="Matched events"
              value={requirements.length}
              detail="Filtered by skills & cities"
            />
            <MetricCard
              label="My proposals"
              value={myProposals.length}
              detail={`${myProposals.filter((p) => p.status === 'ACTIVE').length} active quotes`}
            />
            <MetricCard
              label="Confirmed bookings"
              value={bookings.filter((b) => b.status === 'BOOKED').length}
              detail="Active engagements"
            />
            <MetricCard
              label="Pending requests"
              value={incomingPendingCancellations.length}
              detail="Cancellation responses"
            />
          </section>

          {professionalProfile ? (
            <section className="profile-match-strip">
              <div>
                <p className="eyebrow">Active discovery profile</p>
                <p className="profile-match-copy">
                  Matching{' '}
                  <strong>
                    {professionalProfile.serviceCategories.join(', ') ||
                      'categories'}
                  </strong>{' '}
                  in{' '}
                  <strong>
                    {professionalProfile.serviceLocations.join(', ') ||
                      'locations'}
                  </strong>
                  .
                </p>
              </div>
              <div className="tag-chip-row">
                {professionalProfile.skills.slice(0, 5).map((skill) => (
                  <span className="tag-chip" key={skill}>
                    {skill}
                  </span>
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : (
        <section className="editorial-ledger" aria-label="Client summary">
          <MetricCard
            label="My events"
            value={requirements.length}
            detail="Commissioned briefs"
          />
          <MetricCard
            label="Confirmed bookings"
            value={bookedCount}
            detail="Active engagements"
          />
          <MetricCard
            label="Active proposals"
            value={activeProposalCount}
            detail="Ready for comparison"
          />
          <MetricCard
            label="Reassignments"
            value={reassignmentCount}
            detail="Completed replacements"
          />
        </section>
      )}

      <section className="data-panel" id="requirements">
        <div className="panel-heading">
          <div>
            <h2>
              {role === 'CLIENT'
                ? 'My event requirements'
                : role === 'PROFESSIONAL'
                  ? 'Relevant events & engagements'
                  : 'All platform requirements'}
            </h2>
            <p className="panel-description">
              {role === 'PROFESSIONAL'
                ? 'Open events matching your categories, skills, and service cities, plus events with your submitted proposals.'
                : 'Schedule of events, tags, expected budgets, booked professionals, and statuses.'}
            </p>
          </div>
          {!loading && !error ? (
            <span className="result-count">
              {visibleRequirements.length} of {requirements.length} listed
            </span>
          ) : null}
        </div>

        <div className="filter-toolbar">
          <label className="search-field">
            <span className="sr-only">Search event title or tags</span>
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
              <circle cx="8.75" cy="8.75" r="5.75" />
              <path d="m13 13 4 4" />
            </svg>
            <input
              type="search"
              placeholder="Search titles or tags..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="filter-field">
            <span className="sr-only">Filter by city</span>
            <select value={city} onChange={(event) => setCity(event.target.value)}>
              <option value="">All cities</option>
              {cities.map((cityOption) => (
                <option key={cityOption} value={cityOption}>
                  {cityOption}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-field">
            <span className="sr-only">Filter by category</span>
            <select
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((categoryOption) => (
                <option key={categoryOption} value={categoryOption}>
                  {categoryOption}
                </option>
              ))}
            </select>
          </label>
          <label className="filter-field">
            <span className="sr-only">Filter by status</span>
            <select
              value={status}
              onChange={(event) => {
                const value = event.target.value;
                if (
                  value === '' ||
                  value === 'OPEN' ||
                  value === 'BOOKED' ||
                  value === 'COMPLETED' ||
                  value === 'CANCELLED'
                ) {
                  setStatus(value);
                }
              }}
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="BOOKED">Booked</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>
          <button
            className="text-button clear-filters"
            onClick={resetFilters}
            type="button"
          >
            Clear
          </button>
        </div>

        {loading ? (
          <TableSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={() => setReloadNonce((n) => n + 1)} />
        ) : visibleRequirements.length === 0 ? (
          <EmptyState
            title={
              requirements.length
                ? 'No matching requirements'
                : role === 'PROFESSIONAL'
                  ? 'No matched open events right now'
                  : 'No event requirements yet'
            }
            message={
              requirements.length
                ? 'Adjust your search or filters to view matching events.'
                : role === 'PROFESSIONAL'
                  ? 'Add more service categories, skills, or service locations in your Pro profile to widen discovery.'
                  : 'Publish your first event requirement to start receiving professional quotations.'
            }
          />
        ) : (
          <div className="table-scroll">
            <table className="requirements-table">
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  {role === 'ADMIN' ? <th scope="col">Client</th> : null}
                  <th scope="col">Location</th>
                  <th scope="col">Date</th>
                  <th scope="col">Budget</th>
                  {role === 'PROFESSIONAL' ? (
                    <th scope="col">Match / Quote</th>
                  ) : (
                    <>
                      <th scope="col">Booked professional</th>
                      <th scope="col">Quotes</th>
                    </>
                  )}
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRequirements.map((requirement) => (
                  <tr key={requirement._id}>
                    <td className="table-title-cell">
                      <Link
                        className="event-title-link"
                        href={`/requirements/${encodeURIComponent(requirement._id)}`}
                      >
                        {requirement.title}
                      </Link>
                      <div className="table-submeta">
                        <span>{requirement.category}</span>
                        {(requirement.tags || []).slice(0, 2).map((tag) => (
                          <span key={tag}>· {tag}</span>
                        ))}
                      </div>
                    </td>
                    {role === 'ADMIN' ? (
                      <td>{requirement.clientName || 'Client'}</td>
                    ) : null}
                    <td>
                      <div>{requirement.city}</div>
                      <div className="proposal-id">
                        {requirement.eventType || 'In-Person'}
                      </div>
                    </td>
                    <td className="date-cell">
                      {formatDate(requirement.eventStartTime)}
                    </td>
                    <td className="amount-cell">
                      {formatCurrency(requirement.budget)}
                    </td>
                    {role === 'PROFESSIONAL' ? (
                      <td>
                        {requirement.myProposal ? (
                          <div>
                            <StatusBadge status={requirement.myProposal.status} />
                            <div className="proposal-id">
                              {formatCurrency(requirement.myProposal.quoteAmount)}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span className="match-pill">
                              {requirement.matchScore || 75}% match
                            </span>
                            {requirement.matchedCriteria?.[1] ? (
                              <div className="proposal-id">
                                {requirement.matchedCriteria[1]}
                              </div>
                            ) : null}
                          </div>
                        )}
                      </td>
                    ) : (
                      <>
                        <td>
                          {requirement.currentlyBookedProfessional ? (
                            <div>
                              <strong>
                                {requirement.currentlyBookedProfessional}
                              </strong>
                              <div className="proposal-id">
                                {formatCurrency(
                                  requirement.currentlyBookedQuoteAmount,
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="subtle-text">Unassigned</span>
                          )}
                        </td>
                        <td>
                          <span>
                            {requirement.remainingActiveProposalCount} active
                          </span>
                          {requirement.pendingCancellationRequest ? (
                            <div className="cancellation-note">
                              Cancel pending
                            </div>
                          ) : null}
                        </td>
                      </>
                    )}
                    <td>
                      <StatusBadge status={requirement.status} />
                    </td>
                    <td className="proposal-action-cell">
                      {role === 'CLIENT' && requirement.status === 'OPEN' ? (
                        <button
                          type="button"
                          className="button button-secondary button-sm"
                          onClick={() => {
                            setEditingRequirement(requirement);
                            setShowFormModal(true);
                          }}
                        >
                          Edit
                        </button>
                      ) : null}
                      <Link
                        className="table-action"
                        href={`/requirements/${encodeURIComponent(requirement._id)}`}
                        aria-label={`Inspect ${requirement.title}`}
                      >
                        {role === 'PROFESSIONAL' &&
                        !requirement.myProposal &&
                        requirement.status === 'OPEN'
                          ? 'Quote →'
                          : 'Inspect →'}
                      </Link>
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
