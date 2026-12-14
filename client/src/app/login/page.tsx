'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { getErrorMessage } from '@/lib/format';
import { useRole } from '@/components/dashboard/RoleProvider';

export default function LoginPage() {
  const router = useRouter();
  const { isAuthenticated, login } = useRole();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      router.replace('/workspace');
    }
  }, [isAuthenticated, router]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      if (user.role === 'ADMIN') {
        router.push('/admin');
      } else {
        router.push('/workspace');
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-layout">
      <div className="auth-aside">
        <Link href="/" className="landing-brand landing-brand-light">
          <span className="landing-brand-mark" aria-hidden="true">
            g
          </span>
          <span className="landing-brand-word landing-brand-word-light">
            gather<span>.</span>
          </span>
        </Link>

        <div className="auth-aside-copy">
          <p className="landing-eyebrow landing-eyebrow-rose">
            CURATED EVENT OPERATIONS
          </p>
          <h2>
            Accountable bookings from first brief to final curtain.
          </h2>
          <p>
            Sign in to publish event commissions, compare verified professional
            quotations, manage two-party booking cancellations, or oversee
            platform governance.
          </p>
        </div>

        <div className="auth-aside-footer">
          <span>CLIENT · PROFESSIONAL · ADMINISTRATOR</span>
        </div>
      </div>

      <main className="auth-main">
        <div className="auth-card">
          <p className="eyebrow">SIGN IN</p>
          <h1>Welcome back to Gather</h1>
          <p className="panel-description">
            Enter your account credentials to enter your role-scoped workspace.
          </p>

          <form className="auth-form" onSubmit={(e) => void handleSubmit(e)}>
            <label className="form-field">
              <span>Email address</span>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="you@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span>Password</span>
              <input
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>

            {error ? (
              <div className="form-error" role="alert">
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              className="button button-action auth-submit"
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Sign in to workspace'}
            </button>
          </form>

          <div className="auth-links">
            <span>
              New to Gather? <Link href="/register">Create an account</Link>
            </span>
            <Link href="/">← Back to home</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
