interface MetricCardProps {
  label: string;
  value: number;
  detail: string;
}

export default function MetricCard({
  label,
  value,
  detail,
}: MetricCardProps) {
  return (
    <div className="ledger-cell">
      <div className="ledger-topline">{label}</div>
      <strong className="ledger-value">{value.toLocaleString('en-IN')}</strong>
      <span className="ledger-detail">{detail}</span>
    </div>
  );
}
