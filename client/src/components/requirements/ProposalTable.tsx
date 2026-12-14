import type { Proposal } from '@/types';
import { formatCurrency } from '@/lib/format';
import { EmptyState } from '@/components/dashboard/FeedbackStates';
import StatusBadge from '@/components/dashboard/StatusBadge';

export default function ProposalTable({ proposals }: { proposals: Proposal[] }) {
  if (proposals.length === 0) {
    return (
      <EmptyState
        title="No proposals received"
        message="Proposals associated with this requirement will appear here."
      />
    );
  }

  return (
    <div className="table-scroll">
      <table className="proposals-table">
        <thead>
          <tr>
            <th scope="col">Professional</th>
            <th scope="col">Quote</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {proposals.map((proposal) => (
            <tr key={proposal._id}>
              <td>
                <span className="professional-name">{proposal.professionalName}</span>
                <span className="proposal-id">Proposal {proposal._id.slice(-6)}</span>
              </td>
              <td className="amount-cell">{formatCurrency(proposal.quoteAmount)}</td>
              <td>
                <StatusBadge status={proposal.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
