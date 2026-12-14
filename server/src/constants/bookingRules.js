const MAX_REASSIGNMENTS = 2;
const BOOKING_CUTOFF_MS = 24 * 60 * 60 * 1000;

const ROLES = {
  CLIENT: 'CLIENT',
  PROFESSIONAL: 'PROFESSIONAL',
  ADMIN: 'ADMIN',
};

const ACCOUNT_STATUSES = ['ACTIVE', 'SUSPENDED'];
const AVAILABILITY_STATUSES = ['AVAILABLE', 'LIMITED', 'UNAVAILABLE'];

const REQUIREMENT_STATUSES = ['OPEN', 'BOOKED', 'COMPLETED', 'CANCELLED'];
const PROPOSAL_STATUSES = ['ACTIVE', 'BOOKED', 'CANCELLED', 'REPLACED'];
const BOOKING_STATUSES = ['BOOKED', 'CANCELLED', 'REPLACED'];
const BOOKING_ACTIONS = ['BOOKED', 'CANCELLED', 'REPLACED'];
const CANCELLATION_REQUEST_STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED'];

const DISPUTE_STATUSES = ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED'];
const DISPUTE_CATEGORIES = [
  'LATE_CANCELLATION',
  'NO_SHOW',
  'PRICING_DISPUTE',
  'SERVICE_QUALITY',
  'POLICY_OVERRIDE',
  'OTHER',
];

const AUDIT_ACTIONS = [
  'BOOKING_CREATED',
  'BOOKING_REPLACED',
  'CANCELLATION_REQUESTED',
  'CANCELLATION_ACCEPTED',
  'CANCELLATION_REJECTED',
  'OVERRIDE_CANCEL_BOOKING',
  'OVERRIDE_REASSIGN_BOOKING',
  'OVERRIDE_REQUIREMENT_STATUS',
  'OVERRIDE_RESET_REASSIGNMENTS',
  'REVIEW_CANCELLATION',
  'HANDLE_DISPUTE',
  'USER_STATUS_UPDATED',
  'REQUIREMENT_UPDATED',
];

const EVENT_CATEGORIES = [
  'Wedding',
  'Corporate Conference',
  'Music Festival',
  'Product Launch',
  'Birthday & Milestone',
  'Photography & Film',
  'Catering & Culinary',
  'Private Gala',
  'Exhibition & Pop-Up',
];

const EVENT_TYPES = [
  'In-Person',
  'Outdoor',
  'Indoor Ballroom',
  'Multi-Day Summit',
  'Evening Reception',
  'Hybrid',
  'Intimate Gathering',
];

const CITIES = [
  'Bengaluru',
  'Mumbai',
  'New Delhi',
  'Jaipur',
  'Hyderabad',
  'Pune',
  'Chennai',
  'Goa',
  'Kolkata',
  'Udaipur',
  'Kochi',
  'Chandigarh',
];

const SERVICES_CATALOG = [
  'Stage & Lighting Design',
  'Audio & AV Engineering',
  'Floral & Decor Styling',
  'Live Streaming & Broadcast',
  'Photography & Cinematography',
  'Catering & Beverage Service',
  'Guest Hospitality & Concierge',
  'Artist & Talent Management',
  'Registration & Kiosk Ops',
  'Backup Power & Rigging',
];

const SKILLS_TAGS = [
  'LED Wall',
  'Line Array Sound',
  'DMX Lighting',
  'Mandap & Floral',
  'Keynote Production',
  'Multi-Cam Livestream',
  'Acoustic Treatment',
  'Heritage Decor',
  'VIP Hospitality',
  'Wireless Mic Rig',
  'Outdoor Truss',
  'Cocktail Styling',
  'Editorial Photography',
  'Live Band Mixing',
  'Exhibition Lighting',
];

const BUDGET_RANGES = [
  { label: 'Up to ₹1,00,000', min: 25000, max: 100000, suggested: 85000 },
  { label: '₹1,00,000 – ₹2,00,000', min: 100000, max: 200000, suggested: 150000 },
  { label: '₹2,00,000 – ₹3,50,000', min: 200000, max: 350000, suggested: 250000 },
  { label: '₹3,50,000 – ₹5,00,000', min: 350000, max: 500000, suggested: 400000 },
  { label: '₹5,00,000+', min: 500000, max: 2500000, suggested: 600000 },
];

module.exports = {
  ACCOUNT_STATUSES,
  AUDIT_ACTIONS,
  AVAILABILITY_STATUSES,
  BOOKING_ACTIONS,
  BOOKING_CUTOFF_MS,
  BOOKING_STATUSES,
  BUDGET_RANGES,
  CANCELLATION_REQUEST_STATUSES,
  CITIES,
  DISPUTE_CATEGORIES,
  DISPUTE_STATUSES,
  EVENT_CATEGORIES,
  EVENT_TYPES,
  MAX_REASSIGNMENTS,
  PROPOSAL_STATUSES,
  REQUIREMENT_STATUSES,
  ROLES,
  SERVICES_CATALOG,
  SKILLS_TAGS,
};
