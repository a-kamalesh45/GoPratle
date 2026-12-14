import type { Proposal } from '@/types';
import { formatCurrency } from '@/lib/format';
import { EmptyState } from '@/components/dashboard/FeedbackStates';
import StatusBadge from '@/components/dashboard/StatusBadge';

interface ProposalTableProps {
  proposals: Proposal[];
  actionLabel?: string;
  actionDisabledReason?: string | null;
  busyProposalId?: string | null;
  disqualifiedProfessionalIds?: Set<string>;
  onSelectProposal?: (proposal: Proposal) => void;
  onInspectProfessional?: (proposal: Proposal) => void;
  overrideLabel?: string;
  onOverrideProposal?: (proposal: Proposal) => void;
}

export default function ProposalTable({
  proposals,
  actionLabel,
  actionDisabledReason,
  busyProposalId,
  disqualifiedProfessionalIds,
  onSelectProposal,
  onInspectProfessional,
  overrideLabel,
  onOverrideProposal,
}: ProposalTableProps) {
  if (proposals.length === 0) {
    return (
      <EmptyState
        title="No proposals received"
        message="Proposals visible for this requirement will appear here."
      />
    );
  }

  const showActionColumn = Boolean(onSelectProposal || onOverrideProposal);

  return (
    <div className="table-scroll">
      <table className="proposals-table">
        <thead>
          <tr>
            <th scope="col">Professional</th>
            <th scope="col">Quotation</th>
            <th scope="col">Services &amp; scope</th>
            <th scope="col">Status</th>
            {showActionColumn ? (
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {proposals.map((proposal) => {
            const isBusy = busyProposalId === proposal._id;
            const proUnavailable =
              proposal.professionalProfile?.availability === 'UNAVAILABLE';
            const previouslyDisqualified = Boolean(
              proposal.professionalId &&
                disqualifiedProfessionalIds?.has(proposal.professionalId),
            );
            const itemDisabledReason =
              actionDisabledReason ||
              (proUnavailable
                ? 'Professional is currently unavailable.'
                : previouslyDisqualified
                  ? 'Previously cancelled or replaced professionals cannot be re-selected.'
                  : null);

            const canSelect =
              onSelectProposal &&
              proposal.status === 'ACTIVE' &&
              !itemDisabledReason;
            const canOverride =
              onOverrideProposal &&
              proposal.status === 'ACTIVE' &&
              !proUnavailable &&
              !previouslyDisqualified;

            return (
              <tr key={proposal._id}>
                <td>
                  <div className="pro-cell-head">
                    {onInspectProfessional && proposal.professionalId ? (
                      <button
                        type="button"
                        className="text-button pro-link-btn"
                        onClick={() => onInspectProfessional(proposal)}
                      >
                        {proposal.professionalName}
                      </button>
                    ) : (
                      <span className="professional-name">
                        {proposal.professionalName}
                      </span>
                    )}
                    {proposal.professionalProfile ? (
                      <span className="rating-pill">
                        {proposal.professionalProfile.rating.toFixed(1)} ★
                      </span>
                    ) : null}
                  </div>
                  <span className="proposal-id">
                    {proposal.professionalProfile?.headline ||
                      `Proposal ${proposal._id.slice(-6)}`}
                  </span>
                </td>
                <td>
                  <div className="amount-cell">
                    {formatCurrency(proposal.quoteAmount)}
                  </div>
                  <div className="proposal-id">
                    {proposal.availability || 'Available'}
                  </div>
                </td>
                <td className="proposal-notes-cell">
                  {proposal.cancellationReason ? (
                    <span className="cancellation-note">
                      Cancelled: {proposal.cancellationReason}
                    </span>
                  ) : (
                    <span>
                      {proposal.description ||
                        proposal.notes || (
                          <span className="subtle-text">No notes</span>
                        )}
                    </span>
                  )}
                  {proposal.services && proposal.services.length > 0 ? (
                    <div className="table-submeta">
                      {proposal.services.slice(0, 3).join(' · ')}
                    </div>
                  ) : null}
                </td>
                <td>
                  <StatusBadge status={proposal.status} />
                  {proUnavailable && proposal.status === 'ACTIVE' ? (
                    <div className="cancellation-note">Pro unavailable</div>
                  ) : null}
                </td>
                {showActionColumn ? (
                  <td className="proposal-action-cell">
                    {onSelectProposal && proposal.status === 'ACTIVE' ? (
                      <button
                        type="button"
                        className="button button-action button-sm"
                        disabled={!canSelect || isBusy}
                        title={itemDisabledReason || undefined}
                        onClick={() => onSelectProposal(proposal)}
                      >
                        {isBusy ? 'Booking...' : actionLabel || 'Select'}
                      </button>
                    ) : null}
                    {canOverride ? (
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        disabled={isBusy}
                        onClick={() => onOverrideProposal(proposal)}
                      >
                        {overrideLabel || 'Override assign'}
                      </button>
                    ) : null}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
