'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { getRequirements } from '@/lib/api';
import { formatCurrency, formatDate, getErrorMessage } from '@/lib/format';
import type { Requirement, RequirementStatus } from '@/types';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  TableSkeleton,
} from './FeedbackStates';
import MetricCard from './MetricCard';
import StatusBadge from './StatusBadge';

export default function RequirementsDashboard() {
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState<'' | RequirementStatus>('');

  const loadRequirements = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getRequirements({}, { signal });
      setRequirements(data);
    } catch (loadError) {
      if (signal?.aborted) return;
      setError(getErrorMessage(loadError));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadRequirements(controller.signal);
    return () => controller.abort();
  }, [loadRequirements]);

  const cities = useMemo(
    () => [...new Set(requirements.map((requirement) => requirement.city))].sort(),
    [requirements],
  );
  const categories = useMemo(
    () =>
      [...new Set(requirements.map((requirement) => requirement.category))].sort(),
    [requirements],
  );
  const visibleRequirements = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return requirements.filter((requirement) => {
      return (
        (!normalizedSearch ||
          requirement.title.toLocaleLowerCase().includes(normalizedSearch)) &&
        (!city || requirement.city === city) &&
        (!category || requirement.category === category) &&
        (!status || requirement.status === status)
      );
    });
  }, [requirements, search, city, category, status]);

  const bookedCount = requirements.filter(
    (requirement) => requirement.status === 'BOOKED',
  ).length;
  const activeProposalCount = requirements.reduce(
    (total, requirement) => total + requirement.remainingActiveProposalCount,
    0,
  );
  const reassignmentCount = requirements.reduce(
    (total, requirement) => total + requirement.reassignmentCount,
    0,
  );

  function resetFilters() {
    setSearch('');
    setCity('');
    setCategory('');
    setStatus('');
  }

  return (
    <div className="dashboard-page">
      <section className="page-intro">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h2>Good work starts with a clear view.</h2>
          <p className="page-description">
            Track event commitments, proposals and booking activity in one place.
          </p>
        </div>
        <div className="intro-meta">
          <span className="online-indicator" />
          <span>Connected to event data</span>
        </div>
      </section>

      <section className="metrics-grid" aria-label="Requirement summary">
        <MetricCard
          label="Total requirements"
          value={requirements.length}
          detail="Across all event categories"
          marker="01"
        />
        <MetricCard
          label="Currently booked"
          value={bookedCount}
          detail="Requirements with a confirmed professional"
          marker="02"
        />
        <MetricCard
          label="Active proposals"
          value={activeProposalCount}
          detail="Available for consideration"
          marker="03"
        />
        <MetricCard
          label="Reassignments"
          value={reassignmentCount}
          detail="Successful changes across requirements"
          marker="04"
        />
      </section>

      <section className="data-panel" id="requirements">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">PORTFOLIO</p>
            <h2>Event requirements</h2>
            <p className="panel-description">
              A live view of upcoming events and their current booking position.
            </p>
          </div>
          {!loading && !error ? (
            <span className="result-count">
              {visibleRequirements.length} of {requirements.length} requirements
            </span>
          ) : null}
        </div>

        <div className="filter-toolbar">
          <label className="search-field">
            <span className="sr-only">Search event title</span>
            <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
              <circle cx="8.75" cy="8.75" r="5.75" />
              <path d="m13 13 4 4" />
            </svg>
            <input
              type="search"
              placeholder="Search events"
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
                  value === 'COMPLETED'
                ) {
                  setStatus(value);
                }
              }}
            >
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="BOOKED">Booked</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </label>
          <button
            className="text-button clear-filters"
            onClick={resetFilters}
            type="button"
          >
            Clear filters
          </button>
        </div>

        {loading ? (
          <TableSkeleton />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadRequirements()} />
        ) : visibleRequirements.length === 0 ? (
          <EmptyState
            title={requirements.length ? 'No matching requirements' : 'No requirements yet'}
            message={
              requirements.length
                ? 'Try adjusting your search or filters.'
                : 'Requirements from the backend will appear here when available.'
            }
          />
        ) : (
          <div className="table-scroll">
            <table className="requirements-table">
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  <th scope="col">Category</th>
                  <th scope="col">City</th>
                  <th scope="col">Event date</th>
                  <th scope="col">Booked professional</th>
                  <th scope="col">Booked quote</th>
                  <th scope="col">Active proposals</th>
                  <th scope="col">Status</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleRequirements.map((requirement) => (
                  <tr key={requirement._id}>
                    <td>
                      <Link
                        className="event-title-link"
                        href={`/requirements/${encodeURIComponent(requirement._id)}`}
                      >
                        {requirement.title}
                      </Link>
                    </td>
                    <td>{requirement.category}</td>
                    <td>{requirement.city}</td>
                    <td className="date-cell">{formatDate(requirement.eventStartTime)}</td>
                    <td>
                      {requirement.currentlyBookedProfessional || (
                        <span className="subtle-text">Not booked</span>
                      )}
                    </td>
                    <td className="amount-cell">
                      {formatCurrency(requirement.currentlyBookedQuoteAmount)}
                    </td>
                    <td>{requirement.remainingActiveProposalCount}</td>
                    <td>
                      <StatusBadge status={requirement.status} />
                    </td>
                    <td>
                      <Link
                        className="table-action"
                        href={`/requirements/${encodeURIComponent(requirement._id)}`}
                        aria-label={`View ${requirement.title}`}
                      >
                        View <span aria-hidden="true">→</span>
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
