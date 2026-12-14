'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useRole } from './RoleProvider';

function OverviewIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <rect x="3" y="3" width="5.5" height="5.5" rx="1" />
      <rect x="11.5" y="3" width="5.5" height="5.5" rx="1" />
      <rect x="3" y="11.5" width="5.5" height="5.5" rx="1" />
      <rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1" />
    </svg>
  );
}

function EventsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <rect x="3" y="4.5" width="14" height="12" rx="1.5" />
      <path d="M6.5 3v3M13.5 3v3M3 8h14M6.5 11h2M11.5 11h2M6.5 14h2" />
    </svg>
  );
}

function NavigationLink({
  href,
  active,
  icon,
  children,
}: {
  href: string;
  active: boolean;
  icon: 'overview' | 'events';
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`sidebar-link${active ? ' sidebar-link-active' : ''}`}
      aria-current={active ? 'page' : undefined}
    >
      <span className="sidebar-link-icon">
        {icon === 'overview' ? <OverviewIcon /> : <EventsIcon />}
      </span>
      <span>{children}</span>
    </Link>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { role, setRole } = useRole();
  const isRequirementPage = pathname.startsWith('/requirements/');
  const pageTitle = isRequirementPage ? 'Requirement details' : 'Overview';

  return (
    <div className="app-frame min-h-screen">
      <aside className="sidebar">
        <Link href="/" className="brand" aria-label="Gather home">
          <span className="brand-mark">g</span>
          <span className="brand-name">gather<span>.</span></span>
        </Link>

        <div className="sidebar-section-label">WORKSPACE</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <NavigationLink href="/" active={!isRequirementPage} icon="overview">
            Overview
          </NavigationLink>
          <NavigationLink
            href="/#requirements"
            active={isRequirementPage}
            icon="events"
          >
            Event requirements
          </NavigationLink>
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-note">
          <span className="online-indicator" />
          <div>
            <p>Operations workspace</p>
            <span>Live data from your API</span>
          </div>
        </div>
        <div className="sidebar-footer">EVENT BOOKING MANAGEMENT</div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-heading">
            <span className="topbar-kicker">EVENT OPERATIONS</span>
            <h1>{pageTitle}</h1>
          </div>
          <div className="topbar-actions">
            <label className="role-control">
              <span>Demo role</span>
              <select
                value={role}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value === 'ADMIN' || value === 'CLIENT') setRole(value);
                }}
                aria-label="Select demo role"
              >
                <option value="ADMIN">ADMIN</option>
                <option value="CLIENT">CLIENT</option>
              </select>
            </label>
            <div className="role-user" aria-live="polite">
              <span className={`role-avatar role-avatar-${role.toLowerCase()}`}>
                {role === 'ADMIN' ? 'A' : 'C'}
              </span>
              <div>
                <strong>{role === 'ADMIN' ? 'Admin user' : 'Client user'}</strong>
                <span>{role}</span>
              </div>
            </div>
          </div>
        </header>

        <nav className="mobile-nav" aria-label="Main navigation">
          <NavigationLink href="/" active={!isRequirementPage} icon="overview">
            Overview
          </NavigationLink>
          <NavigationLink
            href="/#requirements"
            active={isRequirementPage}
            icon="events"
          >
            Requirements
          </NavigationLink>
        </nav>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
