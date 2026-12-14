'use client';

import Link from 'next/link';

interface WeddingStationeryCardProps {
  isLinked: boolean;
}

export function WeddingStationeryCard({ isLinked }: WeddingStationeryCardProps) {
  return (
    <article
      className={`stationery-card stationery-wedding${
        isLinked ? ' stationery-card-linked' : ''
      }`}
      aria-label="Featured event: Mehra Family Wedding Reception"
    >
      <div className="stationery-card-head">
        <div>
          <span className="stationery-kicker">
            {isLinked ? 'SELECTED DATE · 14 FEB 2027' : 'COMMISSION · 01'}
          </span>
          <h3 className="stationery-title">Mehra Family Wedding Reception</h3>
          <p className="stationery-location">
            <span>Jaipur</span>
            <span aria-hidden="true">·</span>
            <span>14 Feb 2027</span>
          </p>
        </div>
        <span className="stationery-status stationery-status-open">
          <span className="stationery-status-dot" aria-hidden="true" />
          Open
        </span>
      </div>

      <div className="stationery-vignette" aria-hidden="true">
        <svg viewBox="0 0 320 88" fill="none" className="stationery-etching">
          <rect width="320" height="88" fill="#EFE8DC" />
          <path
            d="M28 76h264M46 76V30M94 76V30M226 76V30M274 76V30"
            stroke="#8B7E6E"
            strokeWidth="1.1"
          />
          <path
            d="M36 30c22-14 46-14 68 0M94 30c38-20 94-20 132 0M216 30c22-14 46-14 68 0"
            stroke="#702D3A"
            strokeWidth="1.2"
          />
          <path
            d="M110 76V40c0-16 22-26 50-26s50 10 50 26v36"
            stroke="#201D1D"
            strokeWidth="1.2"
          />
          <path
            d="M124 76V45c0-11 16-18 36-18s36 7 36 18v31"
            stroke="#8B7E6E"
            strokeWidth="0.9"
            strokeDasharray="2 2"
          />
          <circle cx="70" cy="22" r="2.2" fill="#702D3A" />
          <circle cx="160" cy="14" r="2.6" fill="#702D3A" />
          <circle cx="250" cy="22" r="2.2" fill="#702D3A" />
        </svg>
      </div>

      {/* Smoothly expands on hover / focus-within */}
      <div className="stationery-expand">
        <div className="stationery-expand-inner">
          <dl className="wedding-details-list">
            <div>
              <dt>Venue</dt>
              <dd>Rambagh Courtyard Pavilion, Jaipur</dd>
            </div>
            <div>
              <dt>Requirements</dt>
              <dd>Floral mandap, acoustic lighting &amp; hospitality</dd>
            </div>
            <div>
              <dt>Proposals</dt>
              <dd>5 proposals submitted · 5 active</dd>
            </div>
          </dl>
          <Link href="/workspace" className="stationery-hover-link">
            <span>Inspect proposals</span>
            <span className="stationery-hover-arrow" aria-hidden="true">
              →
            </span>
          </Link>
        </div>
      </div>
    </article>
  );
}
