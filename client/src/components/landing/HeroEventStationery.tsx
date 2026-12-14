'use client';

import { useState } from 'react';
import { CorporateStationeryCard } from './CorporateStationeryCard';
import { CALENDAR_MONTHS, HeroCalendarCard } from './HeroCalendarCard';
import { WeddingStationeryCard } from './WeddingStationeryCard';

export default function HeroEventStationery() {
  // Default to February 2027 with February 14 selected so the editorial connection is immediately clear and interactive
  const [monthCursor, setMonthCursor] = useState(0);
  const [selectedDay, setSelectedDay] = useState<number | null>(14);

  const currentMonth = CALENDAR_MONTHS[monthCursor];
  const isWeddingLinked =
    currentMonth.monthIndex === 1 && selectedDay === 14;
  const isCorporateLinked =
    currentMonth.monthIndex === 2 && selectedDay === 20;

  function handleStepMonth(delta: -1 | 1) {
    setMonthCursor((prev) => {
      const next = (prev + delta + CALENDAR_MONTHS.length) % CALENDAR_MONTHS.length;
      const nextMonth = CALENDAR_MONTHS[next];
      const firstFeatured = Object.keys(nextMonth.eventDays)[0];
      setSelectedDay(firstFeatured ? Number(firstFeatured) : null);
      return next;
    });
  }

  return (
    <div
      className="hero-stationery-stage"
      aria-label="Interactive event stationery composition"
    >
      {/* Subtle connecting cue lines illuminated when related dates are selected */}
      <svg
        className="stationery-connectors"
        viewBox="0 0 560 490"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M270 112 C320 112, 330 148, 354 148"
          className={`connector-path${isWeddingLinked ? ' connector-path-active' : ''}`}
        />
        <path
          d="M354 316 C324 316, 316 376, 286 376"
          className={`connector-path${isCorporateLinked ? ' connector-path-active' : ''}`}
        />
      </svg>

      <div className="stationery-slot stationery-slot-wedding hero-stagger hero-stagger-3">
        <WeddingStationeryCard isLinked={isWeddingLinked} />
      </div>

      <div className="stationery-slot stationery-slot-calendar hero-stagger hero-stagger-4">
        <HeroCalendarCard
          monthCursor={monthCursor}
          selectedDay={selectedDay}
          onStepMonth={handleStepMonth}
          onSelectDay={(day) => setSelectedDay(day)}
        />
      </div>

      <div className="stationery-slot stationery-slot-corporate hero-stagger hero-stagger-5">
        <CorporateStationeryCard isLinked={isCorporateLinked} />
      </div>
    </div>
  );
}
