'use client';

import type { AdminAnalytics } from '@/types';
import { formatCurrency } from '@/lib/format';
import StatusBadge from '@/components/dashboard/StatusBadge';
import MetricCard from '@/components/dashboard/MetricCard';

export default function AdminAnalyticsView({
  analytics,
}: {
  analytics: AdminAnalytics;
}) {
  const { summary, charts } = analytics;
  const maxEventsPoint = Math.max(
    1,
    ...charts.eventsOverTime.map((d) => Math.max(d.events, d.booked)),
  );
  const maxCategoryCount = Math.max(
    1,
    ...charts.popularCategories.map((c) => c.count),
  );
  const maxCityCount = Math.max(1, ...charts.activeCities.map((c) => c.count));

  return (
    <div className="analytics-stack">
      <section className="editorial-ledger" aria-label="Platform totals">
        <MetricCard
          label="Registered accounts"
          value={summary.totalClients + summary.totalProfessionals}
          detail={`${summary.totalClients} clients · ${summary.totalProfessionals} professionals`}
        />
        <MetricCard
          label="Event requirements"
          value={summary.totalRequirements}
          detail={`${summary.openRequirements} open · ${summary.bookedRequirements} booked`}
        />
        <MetricCard
          label="Confirmed bookings"
          value={summary.confirmedBookings}
          detail={`${summary.activeProposals} active quotes · ${summary.cancelledBookings} cancelled`}
        />
        <MetricCard
          label="Pending actions"
          value={summary.pendingCancellationRequests + summary.pendingDisputes}
          detail={`${summary.pendingCancellationRequests} cancellations · ${summary.pendingDisputes} disputes`}
        />
      </section>

      <section className="analytics-rates-grid">
        <article className="rate-card">
          <div className="rate-ring" aria-hidden="true">
            <svg viewBox="0 0 64 64">
              <circle className="rate-ring-bg" cx="32" cy="32" r="26" />
              <circle
                className="rate-ring-fill"
                cx="32"
                cy="32"
                r="26"
                strokeDasharray={`${Math.round((summary.proposalConversionRate / 100) * 163.36)} 163.36`}
              />
            </svg>
            <span>{summary.proposalConversionRate}%</span>
          </div>
          <div>
            <p className="eyebrow">Conversion</p>
            <h3>Proposal-to-booking rate</h3>
            <p className="panel-description">
              {summary.totalBookings} bookings confirmed from{' '}
              {summary.totalProposals} proposals.
            </p>
          </div>
        </article>

        <article className="rate-card">
          <div className="rate-ring rate-ring-dark" aria-hidden="true">
            <svg viewBox="0 0 64 64">
              <circle className="rate-ring-bg" cx="32" cy="32" r="26" />
              <circle
                className="rate-ring-fill"
                cx="32"
                cy="32"
                r="26"
                strokeDasharray={`${Math.round((summary.cancellationRate / 100) * 163.36)} 163.36`}
              />
            </svg>
            <span>{summary.cancellationRate}%</span>
          </div>
          <div>
            <p className="eyebrow">Stability</p>
            <h3>Booking cancellation rate</h3>
            <p className="panel-description">
              {summary.cancelledBookings} cancelled across {summary.totalBookings}{' '}
              bookings.
            </p>
          </div>
        </article>

        <article className="rate-card">
          <div className="rate-stat-badge">
            <strong>{summary.totalReassignments}</strong>
            <span>Replaced</span>
          </div>
          <div>
            <p className="eyebrow">Continuity</p>
            <h3>Replacement bookings</h3>
            <p className="panel-description">
              Audited replacement selections preserving prior booking history.
            </p>
          </div>
        </article>
      </section>

      <section className="analytics-charts-grid">
        <article className="data-panel">
          <div className="panel-heading">
            <div>
              <h2>Events created &amp; booked</h2>
              <p className="panel-description">Monthly volume breakdown</p>
            </div>
            <div className="chart-legend">
              <span>
                <i className="legend-dot legend-dot-black" /> Created
              </span>
              <span>
                <i className="legend-dot legend-dot-burgundy" /> Booked
              </span>
            </div>
          </div>
          <div className="chart-body">
            {charts.eventsOverTime.length === 0 ? (
              <p className="subtle-text">No monthly event data recorded yet.</p>
            ) : (
              <div className="svg-bar-chart" role="img" aria-label="Events created over time">
                {charts.eventsOverTime.map((item) => {
                  const totalH = Math.round((item.events / maxEventsPoint) * 132);
                  const bookedH = Math.round((item.booked / maxEventsPoint) * 132);
                  return (
                    <div className="bar-group" key={item.period}>
                      <div className="bar-pair">
                        <div
                          className="bar-col bar-col-black"
                          style={{ height: `${Math.max(10, totalH)}px` }}
                          title={`${item.period}: ${item.events} created`}
                        >
                          <span>{item.events}</span>
                        </div>
                        <div
                          className="bar-col bar-col-burgundy"
                          style={{ height: `${Math.max(6, bookedH)}px` }}
                          title={`${item.period}: ${item.booked} booked`}
                        >
                          <span>{item.booked}</span>
                        </div>
                      </div>
                      <span className="bar-label">{item.period}</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </article>

        <article className="data-panel">
          <div className="panel-heading">
            <div>
              <h2>Reassignment trends</h2>
              <p className="panel-description">Replacements recorded per month</p>
            </div>
            <span className="result-count">
              {summary.totalReassignments} total
            </span>
          </div>
          <div className="chart-body">
            {charts.reassignmentTrends.length === 0 ? (
              <p className="subtle-text">No reassignments recorded yet.</p>
            ) : (
              <div className="horizontal-bars">
                {charts.reassignmentTrends.map((row) => (
                  <div className="hbar-row" key={row.period}>
                    <span className="hbar-label">{row.period}</span>
                    <div className="hbar-track">
                      <div
                        className="hbar-fill hbar-fill-rose"
                        style={{
                          width: `${Math.min(100, Math.max(18, row.reassignments * 35))}%`,
                        }}
                      />
                    </div>
                    <strong className="hbar-val">{row.reassignments}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        </article>

        <article className="data-panel">
          <div className="panel-heading">
            <div>
              <h2>Popular event categories</h2>
              <p className="panel-description">Demand by event discipline</p>
            </div>
          </div>
          <div className="chart-body">
            <div className="horizontal-bars">
              {charts.popularCategories.map((row) => (
                <div className="hbar-row" key={row.category}>
                  <span className="hbar-label">{row.category}</span>
                  <div className="hbar-track">
                    <div
                      className="hbar-fill"
                      style={{
                        width: `${Math.round((row.count / maxCategoryCount) * 100)}%`,
                      }}
                    />
                  </div>
                  <strong className="hbar-val">
                    {row.count} ({row.booked} booked)
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </article>

        <article className="data-panel">
          <div className="panel-heading">
            <div>
              <h2>Most active cities</h2>
              <p className="panel-description">Geographic event distribution</p>
            </div>
          </div>
          <div className="chart-body">
            <div className="horizontal-bars">
              {charts.activeCities.map((row) => (
                <div className="hbar-row" key={row.city}>
                  <span className="hbar-label">{row.city}</span>
                  <div className="hbar-track">
                    <div
                      className="hbar-fill hbar-fill-black"
                      style={{
                        width: `${Math.round((row.count / maxCityCount) * 100)}%`,
                      }}
                    />
                  </div>
                  <strong className="hbar-val">
                    {row.count} ({row.booked} booked)
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </article>
      </section>

      <section className="data-panel">
        <div className="panel-heading">
          <div>
            <h2>Professional activity</h2>
            <p className="panel-description">
              Quotation volume, win count, cancellations, and availability.
            </p>
          </div>
          <span className="result-count">
            {charts.professionalActivity.length} professionals
          </span>
        </div>
        <div className="table-scroll">
          <table className="requirements-table">
            <thead>
              <tr>
                <th scope="col">Professional</th>
                <th scope="col">Availability</th>
                <th scope="col">Rating</th>
                <th scope="col">Proposals</th>
                <th scope="col">Bookings won</th>
                <th scope="col">Cancelled</th>
                <th scope="col">Total quoted</th>
              </tr>
            </thead>
            <tbody>
              {charts.professionalActivity.map((pro) => (
                <tr key={pro.professionalId}>
                  <td>
                    <span className="professional-name">
                      {pro.professionalName}
                    </span>
                    <span className="proposal-id">{pro.professionalId}</span>
                  </td>
                  <td>
                    <StatusBadge status={pro.availability} />
                  </td>
                  <td className="amount-cell">{pro.rating.toFixed(1)} ★</td>
                  <td>{pro.proposalsSubmitted}</td>
                  <td>{pro.bookedCount}</td>
                  <td>{pro.cancelledCount}</td>
                  <td className="amount-cell">
                    {formatCurrency(pro.totalQuotedValue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
