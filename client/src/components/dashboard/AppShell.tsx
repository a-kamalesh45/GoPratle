'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import type { UserRole } from '@/types';
import { LoadingState } from './FeedbackStates';
import { useRole } from './RoleProvider';

type NavIconKey =
  | 'overview'
  | 'bookings'
  | 'proposals'
  | 'disputes'
  | 'admin'
  | 'profile';

function NavIcon({ kind }: { kind: NavIconKey }) {
  if (kind === 'overview') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
        <rect x="3" y="3" width="5.5" height="5.5" rx="1.5" />
        <rect x="11.5" y="3" width="5.5" height="5.5" rx="1.5" />
        <rect x="3" y="11.5" width="5.5" height="5.5" rx="1.5" />
        <rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1.5" />
      </svg>
    );
  }
  if (kind === 'bookings') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
        <path d="M4.5 5.5A2 2 0 0 1 6.5 3.5h7a2 2 0 0 1 2 2v11l-5.5-2.8-5.5 2.8v-11Z" />
      </svg>
    );
  }
  if (kind === 'proposals') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
        <path d="M5 3.5h7.5L16 7v9.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 4 16.5V5a1.5 1.5 0 0 1 1-1.5Z" />
        <path d="M7 10.5h6M7 13.5h4" />
      </svg>
    );
  }
  if (kind === 'disputes') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
        <path d="M10 3.2 17 16H3L10 3.2Z" />
        <path d="M10 8v3.5M10 13.8v.2" />
      </svg>
    );
  }
  if (kind === 'profile') {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
        <circle cx="10" cy="7" r="3" />
        <path d="M4.2 16.5c.8-2.6 3-4 5.8-4s5 1.4 5.8 4" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M10 2.5 16 5v4.8c0 3.8-2.5 6.8-6 7.7-3.5-.9-6-3.9-6-7.7V5l6-2.5Z" />
      <path d="m7.8 10.2 1.6 1.6 3.1-3.4" />
    </svg>
  );
}

function getPageLabel(pathname: string) {
  if (pathname.startsWith('/requirements/')) return 'Event dossier';
  if (pathname.startsWith('/bookings')) return 'Bookings & cancellations';
  if (pathname.startsWith('/proposals')) return 'Proposal desk';
  if (pathname.startsWith('/disputes')) return 'Disputes';
  if (pathname.startsWith('/admin')) return 'Admin console';
  if (pathname.startsWith('/profile')) return 'Profile & settings';
  return 'Overview';
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const {
    role,
    account,
    accounts,
    loading,
    switching,
    isAuthenticated,
    setRole,
    selectAccount,
  } = useRole();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isPublicRoute =
    pathname === '/' || pathname === '/login' || pathname === '/register';

  if (isPublicRoute) {
    return <>{children}</>;
  }

  if (loading) {
    return (
      <div className="auth-gate-shell">
        <LoadingState label="Preparing your Gather workspace" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="auth-gate-shell">
        <div className="auth-card">
          <Link href="/" className="landing-brand">
            <span className="landing-brand-mark" aria-hidden="true">
              g
            </span>
            <span className="landing-brand-word">
              gather<span>.</span>
            </span>
          </Link>
          <p className="eyebrow" style={{ marginTop: 22 }}>
            Session required
          </p>
          <h1>Sign in to Gather</h1>
          <p className="panel-description">
            Choose a workspace account or sign in with your credentials.
          </p>
          <div className="intro-actions" style={{ marginTop: 22 }}>
            <Link href="/login" className="button button-action">
              Sign in
            </Link>
            <Link href="/register" className="button button-secondary">
              Create account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const roleAccounts = accounts.filter((item) => item.role === role);
  const pageLabel = getPageLabel(pathname);

  const navItems: {
    href: string;
    label: string;
    icon: NavIconKey;
    active: boolean;
  }[] = [
    {
      href: '/workspace',
      label: role === 'PROFESSIONAL' ? 'Opportunities' : 'Overview',
      icon: 'overview',
      active: pathname === '/workspace' || pathname.startsWith('/requirements/'),
    },
    ...(role === 'PROFESSIONAL' || role === 'ADMIN'
      ? [
          {
            href: '/proposals',
            label: role === 'ADMIN' ? 'All proposals' : 'My proposals',
            icon: 'proposals' as NavIconKey,
            active: pathname.startsWith('/proposals'),
          },
        ]
      : []),
    {
      href: '/bookings',
      label: 'Bookings',
      icon: 'bookings',
      active: pathname.startsWith('/bookings'),
    },
    {
      href: '/disputes',
      label: 'Disputes',
      icon: 'disputes',
      active: pathname.startsWith('/disputes'),
    },
    ...(role === 'ADMIN'
      ? [
          {
            href: '/admin',
            label: 'Admin console',
            icon: 'admin' as NavIconKey,
            active: pathname.startsWith('/admin'),
          },
        ]
      : []),
    {
      href: '/profile',
      label: role === 'PROFESSIONAL' ? 'Pro profile' : 'Settings',
      icon: 'profile',
      active: pathname.startsWith('/profile'),
    },
  ];

  const roleToggleOptions: { key: UserRole; label: string }[] = [
    { key: 'CLIENT', label: 'Client' },
    { key: 'PROFESSIONAL', label: 'Pro' },
    { key: 'ADMIN', label: 'Admin' },
  ];

  return (
    <div className="app-frame min-h-screen">
      <aside
        className={`sidebar${mobileMenuOpen ? ' sidebar-mobile-open' : ''}`}
      >
        <div className="sidebar-top-row">
          <Link
            href="/"
            className="brand"
            aria-label="Gather landing page"
            onClick={() => setMobileMenuOpen(false)}
          >
            <span className="brand-mark">g</span>
            <span className="brand-name">
              gather<span>.</span>
            </span>
          </Link>
          <button
            type="button"
            className="sidebar-mobile-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
          >
            ×
          </button>
        </div>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`sidebar-link${item.active ? ' sidebar-link-active' : ''}`}
              aria-current={item.active ? 'page' : undefined}
            >
              <span className="sidebar-link-icon">
                <NavIcon kind={item.icon} />
              </span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        {/* Bottom Left Sidebar: Profile + Simple Role Toggle & Account Dropdown */}
        <div className="sidebar-account-panel">
          <div className="sidebar-account-header">
            <span
              className={`sidebar-avatar sidebar-avatar-${role.toLowerCase()}`}
              aria-hidden="true"
            >
              {getInitials(account.name)}
            </span>
            <div className="sidebar-account-info">
              <strong>{account.name}</strong>
              <span className="sidebar-account-email">{account.email}</span>
            </div>
          </div>

          <div
            className="sidebar-role-toggle"
            role="group"
            aria-label="Switch active role"
          >
            {roleToggleOptions.map((opt) => (
              <button
                key={opt.key}
                type="button"
                disabled={switching}
                className={`sidebar-role-btn${
                  role === opt.key ? ' sidebar-role-btn-active' : ''
                }`}
                onClick={() => void setRole(opt.key)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Select account"
            className="sidebar-account-select"
            value={account.id}
            disabled={switching || roleAccounts.length === 0}
            onChange={(event) => void selectAccount(event.target.value)}
          >
            {roleAccounts.length === 0 ? (
              <option value={account.id}>{account.name}</option>
            ) : (
              roleAccounts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {item.city ? ` · ${item.city}` : ''}
                </option>
              ))
            )}
          </select>

          <div className="sidebar-account-links">
            <Link href="/profile" onClick={() => setMobileMenuOpen(false)}>
              Profile settings
            </Link>
            <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
              Sign in
            </Link>
          </div>
        </div>
      </aside>

      {mobileMenuOpen ? (
        <div
          className="sidebar-mobile-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      ) : null}

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="topbar-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              <span />
              <span />
            </button>
            <div className="topbar-breadcrumb">
              <span>Gather</span>
              <span aria-hidden="true">/</span>
              <strong>{pageLabel}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <span className="topbar-context-note">
              <span className="online-indicator" />
              <span>{account.city || 'India Operations'}</span>
            </span>
          </div>
        </header>

        <main className="page-content page-enter">{children}</main>
      </div>
    </div>
  );
}
