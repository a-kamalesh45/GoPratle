'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { getRequirementMetadata } from '@/lib/api';
import { getErrorMessage } from '@/lib/format';
import type { RequirementMetadata } from '@/types';
import { useRole } from '@/components/dashboard/RoleProvider';
import { MultiSelectTags, SearchableSelect } from '@/components/ui/FormControls';

export default function RegisterPage() {
  const router = useRouter();
  const { isAuthenticated, register } = useRole();

  const [metadata, setMetadata] = useState<RequirementMetadata | null>(null);
  const [role, setRole] = useState<'CLIENT' | 'PROFESSIONAL'>('CLIENT');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [phone, setPhone] = useState('');
  const [headline, setHeadline] = useState('');
  const [serviceCategories, setServiceCategories] = useState<string[]>([]);
  const [skills, setSkills] = useState<string[]>([]);
  const [serviceLocations, setServiceLocations] = useState<string[]>(['Bengaluru']);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      router.replace('/workspace');
    }
  }, [isAuthenticated, router]);

  useEffect(() => {
    getRequirementMetadata({ token: null })
      .then(setMetadata)
      .catch(() => {});
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({
        name,
        email,
        password,
        role,
        city,
        phone,
        headline: role === 'PROFESSIONAL' ? headline : undefined,
        serviceCategories: role === 'PROFESSIONAL' ? serviceCategories : undefined,
        skills: role === 'PROFESSIONAL' ? skills : undefined,
        serviceLocations: role === 'PROFESSIONAL' ? serviceLocations : undefined,
      });
      router.push('/workspace');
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
          <p className="landing-eyebrow landing-eyebrow-rose">JOIN THE PLATFORM</p>
          <h2>Commission events or showcase your craft.</h2>
          <p>
            Clients publish structured event briefs and compare transparent
            quotations. Professionals match with relevant commissions by skill,
            category, and city.
          </p>
        </div>

        <div className="auth-aside-footer">
          <span>ROLE-BASED ACCESS · JWT AUTHENTICATION</span>
        </div>
      </div>

      <main className="auth-main">
        <div className="auth-card auth-card-wide">
          <p className="eyebrow">CREATE ACCOUNT</p>
          <h1>Register for Gather</h1>
          <p className="panel-description">
            Choose your account type to configure your workspace.
          </p>

          <div className="role-toggle-tabs" role="radiogroup" aria-label="Account role">
            <button
              type="button"
              role="radio"
              aria-checked={role === 'CLIENT'}
              className={`role-toggle-tab${role === 'CLIENT' ? ' role-toggle-tab-active' : ''}`}
              onClick={() => setRole('CLIENT')}
            >
              <strong>Event Client</strong>
              <span>Organise events &amp; hire professionals</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={role === 'PROFESSIONAL'}
              className={`role-toggle-tab${role === 'PROFESSIONAL' ? ' role-toggle-tab-active' : ''}`}
              onClick={() => setRole('PROFESSIONAL')}
            >
              <strong>Event Professional</strong>
              <span>Discover matched events &amp; quote</span>
            </button>
          </div>

          <form className="form-grid" style={{ padding: 0, marginTop: 20 }} onSubmit={(e) => void handleSubmit(e)}>
            <label className="form-field">
              <span>Full name *</span>
              <input
                type="text"
                required
                placeholder="e.g., Priya Nair"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="form-field">
              <span>Email address *</span>
              <input
                type="email"
                required
                placeholder="you@domain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="form-field">
              <span>Password (min 6 chars) *</span>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Create a secure password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <SearchableSelect
              label="Primary city"
              value={city}
              options={metadata?.cities || ['Bengaluru', 'Mumbai', 'New Delhi', 'Jaipur', 'Hyderabad', 'Pune']}
              onChange={(val) => {
                setCity(val);
                if (role === 'PROFESSIONAL' && !serviceLocations.includes(val)) {
                  setServiceLocations((prev) => [...prev, val]);
                }
              }}
            />

            {role === 'PROFESSIONAL' ? (
              <>
                <label className="form-field form-field-full">
                  <span>Studio / professional headline</span>
                  <input
                    type="text"
                    placeholder="e.g., Executive Stage & Lighting Director"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                  />
                </label>
                <MultiSelectTags
                  label="Service categories"
                  selected={serviceCategories}
                  options={metadata?.categories || ['Corporate Conference', 'Wedding', 'Product Launch', 'Music Festival']}
                  placeholder="Filter categories..."
                  onChange={setServiceCategories}
                />
                <MultiSelectTags
                  label="Core skills & capabilities"
                  selected={skills}
                  options={metadata?.tags || ['Keynote Production', 'LED Wall', 'Mandap & Floral', 'DMX Lighting']}
                  placeholder="Filter skills..."
                  onChange={setSkills}
                />
                <MultiSelectTags
                  label="Service locations"
                  selected={serviceLocations}
                  options={metadata?.cities || ['Bengaluru', 'Mumbai', 'New Delhi', 'Jaipur', 'Hyderabad', 'Pune']}
                  placeholder="Filter cities..."
                  onChange={setServiceLocations}
                />
              </>
            ) : (
              <label className="form-field form-field-full">
                <span>Phone (optional)</span>
                <input
                  type="tel"
                  placeholder="+91 98XXX XXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </label>
            )}

            {error ? (
              <div className="form-error form-field-full" role="alert">
                {error}
              </div>
            ) : null}

            <div className="form-actions form-field-full">
              <button
                type="submit"
                className="button button-action auth-submit"
                disabled={submitting}
              >
                {submitting ? 'Creating account...' : 'Create account'}
              </button>
            </div>
          </form>

          <div className="auth-links">
            <span>
              Already registered? <Link href="/login">Sign in</Link>
            </span>
            <Link href="/">← Back to home</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
