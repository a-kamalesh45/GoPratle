'use client';

import { useMemo } from 'react';

export interface CalendarMonthConfig {
  year: number;
  monthIndex: number; // 0-indexed
  label: string;
  eventDays: Record<number, { title: string; target: 'wedding' | 'corporate' | 'showcase' }>;
}

export const CALENDAR_MONTHS: CalendarMonthConfig[] = [
  {
    year: 2027,
    monthIndex: 1,
    label: 'February 2027',
    eventDays: {
      14: { title: 'Mehra Family Wedding · Jaipur', target: 'wedding' },
    },
  },
  {
    year: 2027,
    monthIndex: 2,
    label: 'March 2027',
    eventDays: {
      20: { title: 'Corporate Conference · Bengaluru', target: 'corporate' },
    },
  },
  {
    year: 2027,
    monthIndex: 3,
    label: 'April 2027',
    eventDays: {
      10: { title: 'Founders Demo Day · Hyderabad', target: 'showcase' },
      18: { title: 'Spring Gala Showcase · Mumbai', target: 'showcase' },
    },
  },
];

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

interface HeroCalendarCardProps {
  monthCursor: number;
  selectedDay: number | null;
  onStepMonth: (delta: -1 | 1) => void;
  onSelectDay: (day: number) => void;
}

export function HeroCalendarCard({
  monthCursor,
  selectedDay,
  onStepMonth,
  onSelectDay,
}: HeroCalendarCardProps) {
  const currentMonth = CALENDAR_MONTHS[monthCursor];

  const days = useMemo(() => {
    const firstWeekday = new Date(
      currentMonth.year,
      currentMonth.monthIndex,
      1,
    ).getDay();
    const daysInMonth = new Date(
      currentMonth.year,
      currentMonth.monthIndex + 1,
      0,
    ).getDate();

    const cells: Array<{ day: number | null; key: string }> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ day: null, key: `empty-${i}` });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({ day: d, key: `day-${d}` });
    }
    return cells;
  }, [currentMonth]);

  const selectedEvent =
    selectedDay !== null ? currentMonth.eventDays[selectedDay] : undefined;
  const shortMonth = currentMonth.label.split(' ')[0];

  return (
    <aside
      className="stationery-card stationery-calendar"
      aria-label={`Event calendar: ${currentMonth.label}`}
    >
      <div className="calendar-header">
        <button
          type="button"
          className="calendar-nav-btn"
          onClick={() => onStepMonth(-1)}
          aria-label="Previous month"
        >
          ‹
        </button>
        <div key={currentMonth.label} className="calendar-month-label">
          {currentMonth.label}
        </div>
        <button
          type="button"
          className="calendar-nav-btn"
          onClick={() => onStepMonth(1)}
          aria-label="Next month"
        >
          ›
        </button>
      </div>

      <div className="calendar-weekdays" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>

      <div
        key={`${currentMonth.year}-${currentMonth.monthIndex}`}
        className="calendar-grid calendar-grid-animate"
        role="grid"
        aria-label={currentMonth.label}
      >
        {days.map((cell) => {
          if (cell.day === null) {
            return <span key={cell.key} className="calendar-cell-empty" />;
          }

          const hasEvent = Boolean(currentMonth.eventDays[cell.day]);
          const isSelected = cell.day === selectedDay;

          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => onSelectDay(cell.day!)}
              className={`calendar-day${
                isSelected ? ' calendar-day-selected' : ''
              }${hasEvent ? ' calendar-day-has-event' : ''}`}
              aria-pressed={isSelected}
              aria-label={`${cell.day} ${currentMonth.label}${
                hasEvent
                  ? `, ${currentMonth.eventDays[cell.day].title}`
                  : ''
              }`}
            >
              <span>{cell.day}</span>
              {hasEvent ? (
                <span className="calendar-event-pip" aria-hidden="true" />
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="calendar-footer">
        <span
          className={`calendar-footer-dot${
            selectedEvent ? ' calendar-footer-dot-active' : ''
          }`}
          aria-hidden="true"
        />
        <span>
          {selectedDay === null
            ? 'Select a date to inspect schedule'
            : selectedEvent
              ? `${selectedDay} ${shortMonth} · ${selectedEvent.title}`
              : `${selectedDay} ${shortMonth} · Open for commissioning`}
        </span>
      </div>
    </aside>
  );
}
