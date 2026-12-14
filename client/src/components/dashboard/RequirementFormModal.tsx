'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  createRequirement,
  getRequirementMetadata,
  updateRequirement,
} from '@/lib/api';
import { getErrorMessage } from '@/lib/format';
import type { Requirement, RequirementMetadata } from '@/types';
import { MultiSelectTags, SearchableSelect } from '@/components/ui/FormControls';
import EditorialModal from './EditorialModal';

interface RequirementFormModalProps {
  open: boolean;
  token: string | null;
  initialRequirement?: Requirement | null;
  onClose: () => void;
  onSaved: (requirement: Requirement, mode: 'create' | 'edit') => void;
}

function toDatetimeLocalValue(iso?: string | null) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function RequirementFormBody({
  token,
  metadata,
  initialRequirement,
  onClose,
  onSaved,
}: {
  token: string | null;
  metadata: RequirementMetadata | null;
  initialRequirement?: Requirement | null;
  onClose: () => void;
  onSaved: (requirement: Requirement, mode: 'create' | 'edit') => void;
}) {
  const isEditing = Boolean(initialRequirement);

  const [title, setTitle] = useState(initialRequirement?.title || '');
  const [category, setCategory] = useState(
    initialRequirement?.category || 'Corporate Conference',
  );
  const [eventType, setEventType] = useState(
    initialRequirement?.eventType || 'In-Person',
  );
  const [city, setCity] = useState(initialRequirement?.city || 'Bengaluru');
  const [venue, setVenue] = useState(initialRequirement?.venue || '');
  const [eventStartTime, setEventStartTime] = useState(
    toDatetimeLocalValue(initialRequirement?.eventStartTime),
  );
  const [eventEndTime, setEventEndTime] = useState(
    toDatetimeLocalValue(initialRequirement?.eventEndTime),
  );
  const [budget, setBudget] = useState(
    initialRequirement?.budget != null ? String(initialRequirement.budget) : '',
  );
  const [description, setDescription] = useState(
    initialRequirement?.description || '',
  );
  const [requiredServices, setRequiredServices] = useState<string[]>(
    initialRequirement?.requiredServices || [],
  );
  const [tags, setTags] = useState<string[]>(initialRequirement?.tags || []);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        category,
        eventType,
        city,
        venue: venue.trim(),
        eventStartTime: new Date(eventStartTime).toISOString(),
        eventEndTime: eventEndTime ? new Date(eventEndTime).toISOString() : null,
        budget: budget ? Number(budget) : null,
        description: description.trim(),
        requiredServices,
        tags,
      };

      const saved =
        isEditing && initialRequirement
          ? await updateRequirement(initialRequirement._id, payload, { token })
          : await createRequirement(payload, { token });

      onSaved(saved, isEditing ? 'edit' : 'create');
      onClose();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="form-grid" onSubmit={(e) => void handleSubmit(e)}>
      <label className="form-field form-field-full">
        <span>Event title *</span>
        <input
          type="text"
          required
          placeholder="e.g., Annual Product & Design Summit"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>

      <SearchableSelect
        label="Event category"
        required
        value={category}
        options={
          metadata?.categories || [
            'Wedding',
            'Corporate Conference',
            'Music Festival',
            'Product Launch',
            'Birthday & Milestone',
            'Photography & Film',
            'Catering & Culinary',
            'Private Gala',
          ]
        }
        onChange={setCategory}
      />

      <label className="form-field">
        <span>Event type *</span>
        <select
          value={eventType}
          onChange={(e) => setEventType(e.target.value)}
          required
        >
          {(
            metadata?.eventTypes || [
              'In-Person',
              'Outdoor',
              'Indoor Ballroom',
              'Multi-Day Summit',
              'Evening Reception',
              'Hybrid',
              'Intimate Gathering',
            ]
          ).map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </label>

      <SearchableSelect
        label="City"
        required
        value={city}
        options={
          metadata?.cities || [
            'Bengaluru',
            'Mumbai',
            'New Delhi',
            'Jaipur',
            'Hyderabad',
            'Pune',
          ]
        }
        onChange={setCity}
      />

      <label className="form-field">
        <span>Venue / location</span>
        <input
          type="text"
          placeholder="e.g., Taj West End Courtyard"
          value={venue}
          onChange={(e) => setVenue(e.target.value)}
        />
      </label>

      <label className="form-field">
        <span>Start date &amp; time *</span>
        <input
          type="datetime-local"
          required
          value={eventStartTime}
          onChange={(e) => setEventStartTime(e.target.value)}
        />
      </label>

      <label className="form-field">
        <span>End date &amp; time (optional)</span>
        <input
          type="datetime-local"
          value={eventEndTime}
          onChange={(e) => setEventEndTime(e.target.value)}
        />
      </label>

      <div className="form-field form-field-full">
        <span>Expected budget (INR)</span>
        <div className="budget-presets">
          {(metadata?.budgetRanges || []).map((range) => (
            <button
              key={range.label}
              type="button"
              className={`budget-chip${
                Number(budget) === range.suggested ? ' budget-chip-active' : ''
              }`}
              onClick={() => setBudget(String(range.suggested))}
            >
              {range.label}
            </button>
          ))}
        </div>
        <input
          type="number"
          min={1000}
          step={500}
          placeholder="Enter exact budget in INR (e.g., 200000)"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
        />
      </div>

      <MultiSelectTags
        label="Required services"
        selected={requiredServices}
        options={
          metadata?.services || [
            'Stage & Lighting Design',
            'Audio & AV Engineering',
            'Floral & Decor Styling',
            'Live Streaming & Broadcast',
            'Photography & Cinematography',
            'Guest Hospitality & Concierge',
          ]
        }
        placeholder="Search required services..."
        onChange={setRequiredServices}
      />

      <MultiSelectTags
        label="Discovery tags & technical skills"
        selected={tags}
        options={
          metadata?.tags || [
            'LED Wall',
            'Keynote Production',
            'Multi-Cam Livestream',
            'Mandap & Floral',
            'DMX Lighting',
            'VIP Hospitality',
          ]
        }
        placeholder="Search tags..."
        helperText="Professionals whose categories, skills, and locations match these tags will discover this event."
        onChange={setTags}
      />

      <label className="form-field form-field-full">
        <span>Event brief &amp; production scope</span>
        <textarea
          rows={3}
          placeholder="Guest count, stage acoustics, floral palette, or technical deliverables..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>

      {error ? (
        <div className="form-error form-field-full" role="alert">
          {error}
        </div>
      ) : null}

      <div className="form-actions form-field-full">
        <button
          type="button"
          className="button button-secondary"
          onClick={onClose}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="button button-action"
          disabled={submitting}
        >
          {submitting
            ? isEditing
              ? 'Saving changes...'
              : 'Publishing...'
            : isEditing
              ? 'Save changes'
              : 'Publish requirement'}
        </button>
      </div>
    </form>
  );
}

export default function RequirementFormModal({
  open,
  token,
  initialRequirement,
  onClose,
  onSaved,
}: RequirementFormModalProps) {
  const isEditing = Boolean(initialRequirement);
  const [metadata, setMetadata] = useState<RequirementMetadata | null>(null);

  useEffect(() => {
    getRequirementMetadata({ token })
      .then(setMetadata)
      .catch(() => {});
  }, [token]);

  return (
    <EditorialModal
      open={open}
      eyebrow={isEditing ? 'EDIT REQUIREMENT' : 'NEW COMMISSION'}
      title={isEditing ? 'Refine event requirement' : 'Create event requirement'}
      description={
        isEditing
          ? 'Update scope, schedule, services, or discovery tags for this open requirement.'
          : 'Publish a structured brief. Matching professionals will discover your event by category, skills, and city.'
      }
      onClose={onClose}
    >
      {open ? (
        <RequirementFormBody
          key={initialRequirement?._id || 'new'}
          token={token}
          metadata={metadata}
          initialRequirement={initialRequirement}
          onClose={onClose}
          onSaved={onSaved}
        />
      ) : null}
    </EditorialModal>
  );
}
