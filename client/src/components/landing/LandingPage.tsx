'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useRole } from '@/components/dashboard/RoleProvider';
import type { UserRole } from '@/types';
import BrutalistButton from './BrutalistButton';
import HeroEventStationery from './HeroEventStationery';
import LandingNavbar from './LandingNavbar';

const STEPS = [
  {
    number: '01',
    title: 'Create your requirement',
    description:
      'Clients describe their event scope, location, and schedule — publishing a structured brief ready for vetted quotations.',
    meta: 'Structured event brief',
  },
  {
    number: '02',
    title: 'Discover professionals',
    description:
      'Qualified professionals review open commissions and submit clear proposals with transparent quotations and production notes.',
    meta: 'Tailored quotations',
  },
  {
    number: '03',
    title: 'Book with confidence',
    description:
      'Clients compare proposals side by side, confirm the right professional, and manage replacements cleanly when plans evolve.',
    meta: 'Controlled reassignments',
  },
];

const CLIENT_POINTS = [
  'Publish event requirements.',
  'Compare professional quotations.',
  'Manage bookings.',
  'Select replacements when necessary.',
];

const PROFESSIONAL_POINTS = [
  'Discover available opportunities.',
  'Submit proposals.',
  'Manage bookings.',
  'Track proposal statuses.',
];

const TRUST_PILLARS = [
  {
    index: 'I',
    title: 'Structured booking workflows',
    body: 'Role-enforced permissions, single-active-booking guarantees, 24-hour cutoff protections, and capped replacement limits ensure every commitment remains clear.',
  },
  {
    index: 'II',
    title: 'Transparent proposal management',
    body: 'Clients review every quotation in one ledger while professionals track their own proposal states without exposing competing bids.',
  },
  {
    index: 'III',
    title: 'Recorded cancellation reasons',
    body: 'Neither client nor professional can cancel a confirmed booking silently — mandatory cancellation reasons are captured and surfaced for administrative review.',
  },
  {
    index: 'IV',
    title: 'Immutable booking and reassignment history',
    body: 'Every initial confirmation, cancellation, replacement, dispute resolution, and administrative override is appended to a tamper-resistant chronological ledger.',
  },
];

export default function LandingPage() {
  const router = useRouter();
  const { setRole } = useRole();
  const pageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = pageRef.current;
    if (!root) return;

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    const revealTargets = root.querySelectorAll<HTMLElement>('[data-reveal]');
    if (reducedMotion) {
      revealTargets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -48px 0px' },
    );

    revealTargets.forEach((el) => observer.observe(el));

    return () => {
      observer.disconnect();
    };
  }, []);

  async function enterWorkspace(targetRole?: UserRole) {
    if (targetRole) {
      await setRole(targetRole);
    }
    router.push('/workspace');
  }

  return (
    <div ref={pageRef} className="landing-page">
      <LandingNavbar />

      <main>
        {/* HERO SECTION */}
        <section
          className="landing-hero"
          aria-labelledby="hero-headline"
        >
          <div className="landing-hero-media" aria-hidden="true">
            <Image
              src="/bg1.png"
              alt=""
              fill
              priority
              quality={92}
              sizes="100vw"
              className="landing-hero-image"
            />
          </div>
          <div className="landing-hero-scrim" aria-hidden="true" />

          <div className="landing-container landing-hero-content">
            <div className="landing-hero-grid">
              <div className="landing-hero-copy">
                <p className="landing-eyebrow hero-stagger hero-stagger-1">
                  EVENTS, PEOPLE &amp; EXPERIENCES
                </p>

                <h1 id="hero-headline" className="landing-hero-title">
                  <span className="hero-line hero-stagger hero-stagger-2">
                    Every great event
                  </span>
                  <span className="hero-line hero-stagger hero-stagger-3">
                    starts with the{' '}
                    <em className="landing-title-accent">right</em>
                  </span>
                  <span className="hero-line hero-stagger hero-stagger-4">
                    <em className="landing-title-accent">people.</em>
                  </span>
                </h1>

                <p className="landing-hero-subtitle hero-stagger hero-stagger-5">
                  From finding exceptional professionals to managing every detail,
                  Gather brings your entire event booking journey together.
                </p>

                <div className="landing-hero-ctas hero-stagger hero-stagger-6">
                  <BrutalistButton href="/workspace" variant="burgundy" size="md">
                    Explore Gather{' '}
                    <span className="landing-arrow" aria-hidden="true">
                      →
                    </span>
                  </BrutalistButton>
                  <BrutalistButton href="#how-it-works" variant="ivory" size="md">
                    Discover how it works
                  </BrutalistButton>
                </div>
              </div>

              <HeroEventStationery />
            </div>

            <a
              href="#introduction"
              className="landing-scroll-indicator hero-stagger hero-stagger-6"
              aria-label="Scroll to introduction"
            >
              <span className="landing-scroll-line" aria-hidden="true" />
              <span>Scroll to explore</span>
            </a>
          </div>
        </section>

        {/* SECTION A — INTRODUCTION */}
        <section
          id="introduction"
          className="landing-section landing-section-ivory"
          aria-labelledby="intro-headline"
        >
          <div className="landing-container landing-intro-grid">
            <div className="landing-intro-left" data-reveal>
              <p className="landing-eyebrow">THE PLATFORM</p>
              <h2 id="intro-headline" className="landing-section-title">
                A better way to bring events to life.
              </h2>
            </div>

            <div className="landing-intro-right" data-reveal data-delay="1">
              <p className="landing-lead">
                Memorable gatherings depend on disciplined execution behind the
                scenes. Gather connects discerning clients with experienced event
                professionals through a structured proposal and booking lifecycle
                built for clarity from first brief to final curtain.
              </p>
              <p className="landing-body">
                Instead of scattered threads, ambiguous quotes, and undocumented
                last-minute substitutions, every requirement moves through an
                explicit, accountable workflow — giving clients confidence in who
                they commission and professionals clarity on every commitment.
              </p>
              <div className="landing-intro-footnote">
                <span>Structured commissions</span>
                <span aria-hidden="true">·</span>
                <span>Verified quotations</span>
                <span aria-hidden="true">·</span>
                <span>Accountable governance</span>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION B — HOW GATHER WORKS */}
        <section
          id="how-it-works"
          className="landing-section landing-section-cream"
          aria-labelledby="how-headline"
        >
          <div className="landing-container">
            <div className="landing-section-head" data-reveal>
              <p className="landing-eyebrow">THE WORKFLOW</p>
              <h2 id="how-headline" className="landing-section-title">
                Three deliberate steps from brief to booking.
              </h2>
            </div>

            <ol className="landing-steps-grid">
              {STEPS.map((step, index) => (
                <li
                  key={step.number}
                  className="landing-step-item"
                  data-reveal
                  data-delay={String(index + 1)}
                >
                  <div className="landing-step-top">
                    <span className="landing-step-num">{step.number}</span>
                    <span className="landing-step-meta">{step.meta}</span>
                  </div>
                  <h3 className="landing-step-title">{step.title}</h3>
                  <p className="landing-step-desc">{step.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* SECTION C — TWO SIDES, ONE PLATFORM */}
        <section
          className="landing-section landing-section-split"
          aria-label="For clients and for professionals"
        >
          <div className="landing-split-wrapper">
            {/* FOR CLIENTS */}
            <article
              id="for-clients"
              className="landing-split-panel landing-split-clients"
              data-reveal
            >
              <div className="landing-split-inner">
                <p className="landing-eyebrow">FOR CLIENTS</p>
                <h2 className="landing-split-title">
                  Commission with complete oversight.
                </h2>
                <p className="landing-split-lead">
                  Publish your event brief, evaluate competing quotations side by
                  side, and protect your timeline with structured cancellation and
                  replacement rules.
                </p>

                <ul className="landing-checklist">
                  {CLIENT_POINTS.map((point) => (
                    <li key={point}>
                      <span className="landing-check-mark" aria-hidden="true" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                {/* Editorial abstract ledger composition */}
                <div className="editorial-specimen editorial-specimen-light" aria-hidden="true">
                  <div className="specimen-header">
                    <span>CLIENT COMMISSION LEDGER</span>
                    <span className="specimen-tag">OPEN · 2 REASSIGNMENTS LEFT</span>
                  </div>
                  <div className="specimen-row">
                    <div>
                      <strong>Ananya Rao</strong>
                      <span>Stage &amp; Lighting Production</span>
                    </div>
                    <span className="specimen-amount">₹1,85,000</span>
                  </div>
                  <div className="specimen-row specimen-row-highlight">
                    <div>
                      <strong>Vikram Mehta</strong>
                      <span>Full AV &amp; Sound Engineering</span>
                    </div>
                    <span className="specimen-badge">SELECTED</span>
                  </div>
                </div>

                <BrutalistButton
                  variant="ivory"
                  size="md"
                  onClick={() => void enterWorkspace('CLIENT')}
                >
                  Enter Client Workspace{' '}
                  <span className="landing-arrow" aria-hidden="true">
                    →
                  </span>
                </BrutalistButton>
              </div>
            </article>

            {/* FOR PROFESSIONALS */}
            <article
              id="for-professionals"
              className="landing-split-panel landing-split-pros"
              data-reveal
              data-delay="1"
            >
              <div className="landing-split-inner">
                <p className="landing-eyebrow landing-eyebrow-rose">
                  FOR PROFESSIONALS
                </p>
                <h2 className="landing-split-title landing-split-title-light">
                  Present your craft on clear terms.
                </h2>
                <p className="landing-split-lead landing-split-lead-light">
                  Browse open commissions suited to your discipline, submit
                  tailored quotations confidentially, and track every booking state
                  in real time.
                </p>

                <ul className="landing-checklist landing-checklist-light">
                  {PROFESSIONAL_POINTS.map((point) => (
                    <li key={point}>
                      <span
                        className="landing-check-mark landing-check-mark-rose"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                {/* Editorial abstract dark quotation dossier */}
                <div className="editorial-specimen editorial-specimen-dark" aria-hidden="true">
                  <div className="specimen-header specimen-header-dark">
                    <span>PROPOSAL STATUS DOSSIER</span>
                    <span className="specimen-tag-dark">CONFIDENTIAL</span>
                  </div>
                  <div className="specimen-row specimen-row-dark">
                    <div>
                      <strong>Founders Demo Day</strong>
                      <span>Hyderabad · Corporate Conference</span>
                    </div>
                    <span className="specimen-badge-dark">ACTIVE</span>
                  </div>
                  <div className="specimen-row specimen-row-dark">
                    <div>
                      <strong>Annual Leadership Summit</strong>
                      <span>Bengaluru · Confirmed Engagement</span>
                    </div>
                    <span className="specimen-badge-burgundy">BOOKED</span>
                  </div>
                </div>

                <BrutalistButton
                  variant="dark-light"
                  size="md"
                  onClick={() => void enterWorkspace('PROFESSIONAL')}
                >
                  Enter Professional Workspace{' '}
                  <span className="landing-arrow" aria-hidden="true">
                    →
                  </span>
                </BrutalistButton>
              </div>
            </article>
          </div>
        </section>

        {/* SECTION D — TRUST & RELIABILITY */}
        <section
          id="trust"
          className="landing-section landing-section-cream"
          aria-labelledby="trust-headline"
        >
          <div className="landing-container landing-trust-layout">
            <div className="landing-trust-intro" data-reveal>
              <p className="landing-eyebrow">TRUST &amp; GOVERNANCE</p>
              <h2 id="trust-headline" className="landing-section-title">
                Accountability engineered into every booking.
              </h2>
              <p className="landing-body">
                High-stakes events leave little room for ambiguity. Gather
                enforces every rule on the backend — from role boundaries and
                cutoff windows to immutable audit trails — so both parties and
                platform administrators operate from a single source of truth.
              </p>
            </div>

            <div className="landing-trust-grid">
              {TRUST_PILLARS.map((pillar, index) => (
                <article
                  key={pillar.index}
                  className="landing-trust-item"
                  data-reveal
                  data-delay={String((index % 2) + 1)}
                >
                  <span className="landing-trust-index">{pillar.index}</span>
                  <h3>{pillar.title}</h3>
                  <p>{pillar.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION E — FINAL CTA */}
        <section
          className="landing-cta-band"
          aria-labelledby="final-cta-headline"
        >
          <div className="landing-container landing-cta-inner" data-reveal>
            <p className="landing-eyebrow landing-eyebrow-rose">
              BEGIN WITH GATHER
            </p>
            <h2 id="final-cta-headline" className="landing-cta-title">
              Your next great event{' '}
              <em className="landing-cta-accent">starts here.</em>
            </h2>
            <p className="landing-cta-copy">
              Step into the Gather operations workspace to commission a new
              event, submit a professional quotation, or oversee platform
              bookings.
            </p>
            <div className="landing-cta-actions">
              <BrutalistButton href="/workspace" variant="burgundy-light" size="md">
                Enter Gather{' '}
                <span className="landing-arrow" aria-hidden="true">
                  →
                </span>
              </BrutalistButton>
              <BrutalistButton
                variant="dark-light"
                size="md"
                onClick={() => void enterWorkspace('PROFESSIONAL')}
              >
                Join as a professional
              </BrutalistButton>
            </div>
          </div>
        </section>
      </main>

      {/* REFINED FOOTER */}
      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <div className="landing-footer-brand">
            <Link href="/" className="landing-brand landing-brand-light">
              <span className="landing-brand-mark" aria-hidden="true">
                g
              </span>
              <span className="landing-brand-word landing-brand-word-light">
                gather<span>.</span>
              </span>
            </Link>
            <p className="landing-footer-statement">
              A bespoke event booking and operations platform uniting event
              clients, seasoned professionals, and administrative governance in
              one structured ledger.
            </p>
          </div>

          <div className="landing-footer-columns">
            <div>
              <p className="landing-footer-heading">Platform</p>
              <ul className="landing-footer-list">
                <li>
                  <a href="#introduction">About Gather</a>
                </li>
                <li>
                  <a href="#how-it-works">How it works</a>
                </li>
                <li>
                  <a href="#for-clients">For clients</a>
                </li>
                <li>
                  <a href="#for-professionals">For professionals</a>
                </li>
              </ul>
            </div>
            <div>
              <p className="landing-footer-heading">Workspace</p>
              <ul className="landing-footer-list">
                <li>
                  <Link href="/workspace">Operations dashboard</Link>
                </li>
                <li>
                  <Link href="/proposals">Proposals ledger</Link>
                </li>
                <li>
                  <Link href="/disputes">Disputes desk</Link>
                </li>
                <li>
                  <Link href="/admin">Admin governance</Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="landing-container landing-footer-bottom">
          <span>GATHER · EVENT BOOKING &amp; OPERATIONS</span>
          <span>BURGUNDY · CREAM · BLACK EDITORIAL SYSTEM</span>
        </div>
      </footer>
    </div>
  );
}
