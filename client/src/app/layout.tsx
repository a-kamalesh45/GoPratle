import type { Metadata } from 'next';
import { Instrument_Serif, Inter } from 'next/font/google';
import { Suspense, type ReactNode } from 'react';
import AppShell from '@/components/dashboard/AppShell';
import { RoleProvider } from '@/components/dashboard/RoleProvider';
import './globals.css';

const instrumentSerif = Instrument_Serif({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Gather | Bespoke Event Booking & Operations',
  description:
    'Connect with exceptional event professionals through structured proposals, transparent quotations, and accountable booking governance.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${instrumentSerif.variable} ${inter.variable}`}
    >
      <body>
        <RoleProvider>
          <Suspense
            fallback={
              <div className="loading-panel" role="status" aria-live="polite">
                <span className="loading-spinner" />
                <span>Preparing Gather workspace</span>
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
