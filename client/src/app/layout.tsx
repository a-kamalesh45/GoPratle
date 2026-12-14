import type { Metadata } from 'next';
import { Suspense, type ReactNode } from 'react';
import AppShell from '@/components/dashboard/AppShell';
import { RoleProvider } from '@/components/dashboard/RoleProvider';
import './globals.css';

export const metadata: Metadata = {
  title: 'Gather | Event operations',
  description: 'Event booking operations dashboard',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <RoleProvider>
          <Suspense
            fallback={
              <div className="loading-panel" role="status" aria-live="polite">
                <span className="loading-spinner" />
                <span>Loading event workspace</span>
              </div>
            }
          >
            <AppShell>{children}</AppShell>
          </Suspense>
        </RoleProvider>
      </body>
    </html>
  );
}