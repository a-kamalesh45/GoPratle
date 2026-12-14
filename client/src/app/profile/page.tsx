'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  getRequirementMetadata,
  updateAccountProfile,
  updateProfessionalProfile,
} from '@/lib/api';
import { getErrorMessage } from '@/lib/format';
import type {
  AvailabilityStatus,
  PortfolioItem,
  ProfessionalProfile,
  RequirementMetadata,
  UserAccount,
} from '@/types';
import { useRole } from '@/components/dashboard/RoleProvider';
import StatusBadge from '@/components/dashboard/StatusBadge';
import { MultiSelectTags, SearchableSelect } from '@/components/ui/FormControls';

function AccountSettingsSection({
  account,
  token,
  metadata,
  onSuccess,
  onError,
  refreshSession,
}: {
  account: UserAccount;
  token: string | null;
  metadata: RequirementMetadata | null;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  refreshSession: () => Promise<void>;
}) {
  const [name, setName] = useState(account.name || '');
  const [city, setCity] = useState(account.city || '');
  const [phone, setPhone] = useState(account.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);

  async function handleSaveAccount(event: FormEvent) {
    event.preventDefault();
    onSuccess('');
    onError('');
    setSavingAccount(true);
    try {
      await updateAccountProfile(
        {
          name,
          city,
          phone,
          ...(newPassword ? { currentPassword, newPassword } : {}),
        },
        { token },
      );
      setCurrentPassword('');
      setNewPassword('');
      await refreshSession();
      onSuccess('Account settings updated.');
    } catch (err) {
      onError(getErrorMessage(err));
    } finally {
      setSavingAccount(false);
    }
  }

  return (
    <section className="data-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Identity</p>
          <h2>Account settings</h2>
        </div>
        <span className="result-count">{account.role}</span>
      </div>
      <form className="form-grid" onSubmit={(e) => void handleSaveAccount(e)}>
        <label className="form-field">
          <span>Full name *</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="form-field">
          <span>Email address</span>
          <input type="email" disabled value={account.email} />
        </label>
        <SearchableSelect
          label="Primary city"
          value={city}
          options={
            metadata?.cities || [
              'Bengaluru',
              'Mumbai',
              'Jaipur',
              'New Delhi',
              'Hyderabad',
              'Pune',
            ]
          }
          onChange={setCity}
        />
        <label className="form-field">
          <span>Phone</span>
          <input
            type="tel"
            placeholder="+91 98XXX XXXXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label className="form-field">
          <span>Current password (to change)</span>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </label>
        <label className="form-field">
          <span>New password (min 6 chars)</span>
          <input
            type="password"
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </label>
        <div className="form-actions form-field-full">
          <button
            type="submit"
            className="button button-action"
            disabled={savingAccount}
          >
            {savingAccount ? 'Saving...' : 'Save account settings'}
          </button>
        </div>
      </form>
    </section>
  );
}

function ProfessionalProfileSection({
  profile,
  token,
  metadata,
  onSuccess,
  onError,
  refreshSession,
}: {
  profile: ProfessionalProfile | null;
  token: string | null;
  metadata: RequirementMetadata | null;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  refreshSession: () => Promise<void>;
}) {
  const [headline, setHeadline] = useState(profile?.headline || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [availability, setAvailability] = useState<AvailabilityStatus>(
    profile?.availability || 'AVAILABLE',
  );
  const [yearsExperience, setYearsExperience] = useState(
    String(profile?.yearsExperience ?? 5),
  );
  const [serviceCategories, setServiceCategories] = useState<string[]>(
    profile?.serviceCategories || [],
  );
  const [skills, setSkills] = useState<string[]>(profile?.skills || []);
  const [serviceLocations, setServiceLocations] = useState<string[]>(
    profile?.serviceLocations || [],
  );
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>(
    profile?.portfolio || [],
  );

  const [newProjTitle, setNewProjTitle] = useState('');
  const [newProjCategory, setNewProjCategory] = useState('');
  const [newProjCity, setNewProjCity] = useState('');
  const [newProjYear, setNewProjYear] = useState(
    String(new Date().getFullYear()),
  );
  const [newProjDesc, setNewProjDesc] = useState('');
  const [savingPro, setSavingPro] = useState(false);

  async function handleSaveProProfile(event: FormEvent) {
    event.preventDefault();
    onSuccess('');
    onError('');
    setSavingPro(true);
    try {
      await updateProfessionalProfile(
        {
          headline,
          bio,
          availability,
          yearsExperience: Number(yearsExperience) || 0,
          serviceCategories,
          skills,
          serviceLocations,
          portfolio,
        },
        { token },
      );
      await refreshSession();
      onSuccess(
        'Professional profile updated. Your matched event feed will reflect these categories, skills, and locations.',
      );
    } catch (err) {
      onError(getErrorMessage(err));
    } finally {
      setSavingPro(false);
    }
  }

  function addPortfolioItem() {
    if (!newProjTitle.trim()) return;
    setPortfolio((prev) => [
      ...prev,
      {
        title: newProjTitle.trim(),
        category: newProjCategory.trim(),
        city: newProjCity.trim(),
        year: Number(newProjYear) || new Date().getFullYear(),
        description: newProjDesc.trim(),
      },
    ]);
    setNewProjTitle('');
    setNewProjCategory('');
    setNewProjCity('');
    setNewProjDesc('');
  }

  return (
    <section className="data-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Discovery &amp; portfolio</p>
          <h2>Professional profile</h2>
          <p className="panel-description">
            Your service categories, skills, and operating cities govern which
            open event requirements appear in your workspace.
          </p>
        </div>
        {profile ? (
          <span className="rating-pill">
            {profile.rating.toFixed(1)} ★ · {profile.completedEventsCount}{' '}
            completed
          </span>
        ) : null}
      </div>

      <form
        className="form-grid"
        onSubmit={(e) => void handleSaveProProfile(e)}
      >
        <label className="form-field">
          <span>Availability status</span>
          <select
            value={availability}
            onChange={(e) =>
              setAvailability(e.target.value as AvailabilityStatus)
            }
          >
            <option value="AVAILABLE">AVAILABLE — Accepting bookings</option>
            <option value="LIMITED">LIMITED — Select dates only</option>
            <option value="UNAVAILABLE">
              UNAVAILABLE — Pause new selections
            </option>
          </select>
        </label>
        <label className="form-field">
          <span>Years of experience</span>
          <input
            type="number"
            min={0}
            max={60}
            value={yearsExperience}
            onChange={(e) => setYearsExperience(e.target.value)}
          />
        </label>
        <label className="form-field form-field-full">
          <span>Studio / professional headline</span>
          <input
            type="text"
            placeholder="e.g., Executive Conference & Stage Production Director"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
          />
        </label>
        <label className="form-field form-field-full">
          <span>Biography &amp; capabilities</span>
          <textarea
            rows={3}
            placeholder="Describe your production experience, equipment inventory, and crew..."
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </label>

        <MultiSelectTags
          label="Service categories"
          selected={serviceCategories}
          options={metadata?.categories || []}
          onChange={setServiceCategories}
        />

        <MultiSelectTags
          label="Technical skills & tags"
          selected={skills}
          options={[...(metadata?.tags || []), ...(metadata?.services || [])]}
          onChange={setSkills}
        />

        <MultiSelectTags
          label="Service locations"
          selected={serviceLocations}
          options={[...(metadata?.cities || []), 'Pan-India']}
          onChange={setServiceLocations}
        />

        <div className="form-field form-field-full">
          <span>Portfolio highlights ({portfolio.length})</span>
          <div className="portfolio-list">
            {portfolio.map((item, idx) => (
              <div
                className="portfolio-card portfolio-card-edit"
                key={`${item.title}-${idx}`}
              >
                <div>
                  <strong>{item.title}</strong>
                  <span className="proposal-id">
                    {item.category} · {item.city} · {item.year}
                  </span>
                  {item.description ? <p>{item.description}</p> : null}
                </div>
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    setPortfolio((prev) => prev.filter((_, i) => i !== idx))
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </div>

          <div className="portfolio-adder">
            <input
              type="text"
              placeholder="Project title"
              value={newProjTitle}
              onChange={(e) => setNewProjTitle(e.target.value)}
            />
            <input
              type="text"
              placeholder="Category"
              value={newProjCategory}
              onChange={(e) => setNewProjCategory(e.target.value)}
            />
            <input
              type="text"
              placeholder="City"
              value={newProjCity}
              onChange={(e) => setNewProjCity(e.target.value)}
            />
            <input
              type="number"
              placeholder="Year"
              value={newProjYear}
              onChange={(e) => setNewProjYear(e.target.value)}
            />
            <input
              type="text"
              className="portfolio-adder-desc"
              placeholder="Short summary"
              value={newProjDesc}
              onChange={(e) => setNewProjDesc(e.target.value)}
            />
            <button
              type="button"
              className="button button-secondary button-sm"
              onClick={addPortfolioItem}
            >
              + Add project
            </button>
          </div>
        </div>

        <div className="form-actions form-field-full">
          <button
            type="submit"
            className="button button-action"
            disabled={savingPro}
          >
            {savingPro ? 'Saving profile...' : 'Save professional profile'}
          </button>
        </div>
      </form>
    </section>
  );
}

export default function ProfileSettingsPage() {
  const { role, token, account, professionalProfile, refreshSession } =
    useRole();
  const [metadata, setMetadata] = useState<RequirementMetadata | null>(null);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    getRequirementMetadata({ token })
      .then(setMetadata)
      .catch(() => {});
  }, [token]);

  return (
    <div className="dashboard-page">
      <section className="page-intro">
        <div>
          <p className="eyebrow">Account &amp; preferences</p>
          <h2>{account.name}</h2>
          <p className="page-description">
            Manage your Gather identity, password, and{' '}
            {role === 'PROFESSIONAL'
              ? 'service discovery profile (categories, skills, locations, and availability).'
              : 'contact details.'}
          </p>
        </div>
        <div className="intro-actions">
          <StatusBadge status={account.accountStatus || 'ACTIVE'} />
          {role === 'PROFESSIONAL' && professionalProfile ? (
            <StatusBadge status={professionalProfile.availability} />
          ) : null}
        </div>
      </section>

      {successMsg ? (
        <div className="banner banner-success" role="status">
          <span>{successMsg}</span>
        </div>
      ) : null}
      {errorMsg ? (
        <div className="banner banner-error" role="alert">
          <span>{errorMsg}</span>
        </div>
      ) : null}

      <div className="profile-layout">
        <AccountSettingsSection
          key={`${account.id}-${account.name}-${account.city}-${account.phone}`}
          account={account}
          token={token}
          metadata={metadata}
          onSuccess={setSuccessMsg}
          onError={setErrorMsg}
          refreshSession={refreshSession}
        />

        {role === 'PROFESSIONAL' ? (
          <ProfessionalProfileSection
            key={`${professionalProfile?.userId || 'pro'}-${professionalProfile?.availability || ''}-${professionalProfile?.skills.length || 0}`}
            profile={professionalProfile}
            token={token}
            metadata={metadata}
            onSuccess={setSuccessMsg}
            onError={setErrorMsg}
            refreshSession={refreshSession}
          />
        ) : null}
      </div>
    </div>
  );
}
