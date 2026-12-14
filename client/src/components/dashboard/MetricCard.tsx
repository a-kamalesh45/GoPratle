interface MetricCardProps {
  label: string;
  value: number;
  detail: string;
  marker: string;
}

export default function MetricCard({
  label,
  value,
  detail,
  marker,
}: MetricCardProps) {
  return (
    <article className="metric-card">
      <div className="metric-topline">
        <span>{label}</span>
        <span className="metric-marker" aria-hidden="true">
          {marker}
        </span>
      </div>
      <strong className="metric-value">{value.toLocaleString('en-IN')}</strong>
      <span className="metric-detail">{detail}</span>
    </article>
  );
}
