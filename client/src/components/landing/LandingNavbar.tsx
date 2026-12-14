'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import BrutalistButton from './BrutalistButton';

const NAV_ITEMS = [
  { label: 'How it works', href: '#how-it-works' },
  { label: 'For clients', href: '#for-clients' },
  { label: 'For professionals', href: '#for-professionals' },
  { label: 'About', href: '#introduction' },
];

export default function LandingNavbar() {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 28);
    }

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`landing-nav${scrolled ? ' landing-nav-scrolled' : ''}`}
      role="banner"
    >
      <div className="landing-nav-inner">
        <Link href="/" className="landing-brand" aria-label="Gather home">
          <span className="landing-brand-mark" aria-hidden="true">
            g
          </span>
          <span className="landing-brand-word">
            gather<span>.</span>
          </span>
        </Link>

        <nav className="landing-nav-links" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href} className="landing-nav-link">
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="landing-nav-actions">
          <Link href="/login" className="landing-nav-link">
            Sign in
          </Link>
          <BrutalistButton
            href="/workspace"
            variant="burgundy"
            size="sm"
            className="landing-nav-cta-wrap"
          >
            Enter Workspace{' '}
            <span className="landing-arrow" aria-hidden="true">
              →
            </span>
          </BrutalistButton>
          <button
            type="button"
            className="landing-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-drawer"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            <span />
            <span />
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav
          id="landing-mobile-drawer"
          className="landing-mobile-drawer"
          aria-label="Mobile navigation"
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="landing-mobile-link"
              onClick={() => setMenuOpen(false)}
            >
              {item.label}
            </a>
          ))}
          <BrutalistButton
            href="/workspace"
            variant="burgundy"
            size="md"
            className="landing-mobile-cta"
            onClick={() => setMenuOpen(false)}
          >
            Enter Workspace{' '}
            <span className="landing-arrow" aria-hidden="true">
              →
            </span>
          </BrutalistButton>
        </nav>
      ) : null}
    </header>
  );
}
