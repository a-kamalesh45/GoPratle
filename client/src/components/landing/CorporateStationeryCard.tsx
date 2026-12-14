'use client';

interface CorporateStationeryCardProps {
  isLinked: boolean;
}

const BOOKING_STAGES = [
  'Proposal received',
  'Professional selected',
  'Booking confirmed',
];

export function CorporateStationeryCard({ isLinked }: CorporateStationeryCardProps) {
  return (
    <article
      tabIndex={0}
      className={`stationery-card stationery-corporate${
        isLinked ? ' stationery-card-linked' : ''
      }`}
      aria-label="Featured event: Corporate Conference in Bengaluru"
    >
      <div className="corporate-top">
        <div className="corporate-thumb" aria-hidden="true">
          <svg viewBox="0 0 88 72" fill="none" className="stationery-etching">
            <rect width="88" height="72" fill="#282322" />
            <path
              d="M10 60h68M16 60V24l28-10 28 10v36"
              stroke="#A69A8A"
              strokeWidth="1.1"
            />
            <path
              d="M26 60V32M38 60V28M50 60V28M62 60V32"
              stroke="#B88B8E"
              strokeWidth="1"
            />
            <rect
              x="32"
              y="44"
              width="24"
              height="16"
              stroke="#FFFCF6"
              strokeWidth="1"
            />
            <circle cx="44" cy="21" r="2" fill="#702D3A" stroke="#B88B8E" />
          </svg>
        </div>

        <div className="corporate-body">
          <span className="stationery-kicker">
            {isLinked ? 'SELECTED DATE · 20 MAR 2027' : '20 MAR 2027'}
          </span>
          <h3 className="corporate-title">Corporate Conference</h3>
          <p className="stationery-location">Bengaluru</p>
        </div>

        <span className="stationery-status stationery-status-booked">
          <span className="stationery-status-dot" aria-hidden="true" />
          Booked
        </span>
      </div>

      {/* Smoothly reveals miniature booking timeline on hover / focus-within */}
      <div className="stationery-expand">
        <div className="stationery-expand-inner">
          <div className="corporate-timeline-wrap">
            <div className="corporate-progress-track" aria-hidden="true">
              <span className="corporate-progress-fill" />
            </div>
            <ol className="corporate-timeline-steps">
              {BOOKING_STAGES.map((stage, index) => (
                <li key={stage} className={`corporate-step corporate-step-${index + 1}`}>
                  <span className="corporate-step-dot" aria-hidden="true" />
                  <span>{stage}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </article>
  );
}
