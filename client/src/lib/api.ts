import type {
  AccountStatus,
  AdminAnalytics,
  AdminAuditLog,
  AdminUserRecord,
  ApiFailure,
  ApiSuccess,
  AvailabilityStatus,
  Booking,
  BookingHistory,
  CancellationRecord,
  CancellationRequest,
  DemoAccountOption,
  Dispute,
  DisputeCategory,
  PortfolioItem,
  ProfessionalProfile,
  Proposal,
  Requirement,
  RequirementFilters,
  RequirementMetadata,
  UserAccount,
  UserRole,
} from '@/types';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

export const TOKEN_STORAGE_KEY = 'gather_auth_token';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface ApiRequestOptions extends Omit<RequestInit, 'method' | 'body'> {
  token?: string | null;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null) {
  if (typeof window === 'undefined') return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

async function request<T>(
  path: string,
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  options: ApiRequestOptions = {},
  body?: unknown,
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  const token = options.token !== undefined ? options.token : getStoredToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });

  let payload: ApiSuccess<T> | ApiFailure;
  try {
    payload = (await response.json()) as ApiSuccess<T> | ApiFailure;
  } catch {
    throw new ApiError(
      response.ok ? 'The API returned an unreadable response.' : 'The API request failed.',
      response.status,
    );
  }

  if (!response.ok || !payload.success) {
    throw new ApiError(
      payload.success ? 'The API request failed.' : payload.message,
      response.status,
    );
  }

  return payload.data;
}

export function apiGet<T>(path: string, options?: ApiRequestOptions): Promise<T> {
  return request<T>(path, 'GET', options);
}

export function apiPost<T>(
  path: string,
  body: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return request<T>(path, 'POST', options, body);
}

export function apiPatch<T>(
  path: string,
  body: unknown,
  options?: ApiRequestOptions,
): Promise<T> {
  return request<T>(path, 'PATCH', options, body);
}

// ---------------------------------------------------------------------------
// Authentication & Profile
// ---------------------------------------------------------------------------

export interface AuthSessionResponse {
  user: UserAccount;
  professionalProfile: ProfessionalProfile | null;
  token: string;
}

export function getDemoAccounts(options?: ApiRequestOptions) {
  return apiGet<DemoAccountOption[]>('/api/auth/demo-accounts', {
    ...options,
    token: null,
  });
}

export function createDemoSession(userId: string) {
  return apiPost<AuthSessionResponse>(
    '/api/auth/demo-session',
    { userId },
    { token: null },
  );
}

export function loginWithCredentials(input: { email: string; password: string }) {
  return apiPost<AuthSessionResponse>('/api/auth/login', input, { token: null });
}

export function registerAccount(input: {
  name: string;
  email: string;
  password: string;
  role: Extract<UserRole, 'CLIENT' | 'PROFESSIONAL'>;
  city?: string;
  phone?: string;
  headline?: string;
  serviceCategories?: string[];
  skills?: string[];
  serviceLocations?: string[];
}) {
  return apiPost<AuthSessionResponse>('/api/auth/register', input, { token: null });
}

export function getCurrentSession(options?: ApiRequestOptions) {
  return apiGet<{
    user: UserAccount;
    professionalProfile: ProfessionalProfile | null;
  }>('/api/auth/me', options);
}

export function updateAccountProfile(
  input: {
    name?: string;
    city?: string;
    phone?: string;
    currentPassword?: string;
    newPassword?: string;
  },
  options?: ApiRequestOptions,
) {
  return apiPatch<UserAccount>('/api/auth/profile', input, options);
}

export function updateProfessionalProfile(
  input: {
    headline?: string;
    bio?: string;
    serviceCategories?: string[];
    skills?: string[];
    serviceLocations?: string[];
    portfolio?: PortfolioItem[];
    availability?: AvailabilityStatus;
    yearsExperience?: number;
  },
  options?: ApiRequestOptions,
) {
  return apiPatch<ProfessionalProfile>('/api/auth/professional-profile', input, options);
}

export function getProfessionalPublicProfile(
  userId: string,
  options?: ApiRequestOptions,
) {
  return apiGet<ProfessionalProfile>(
    `/api/auth/professionals/${encodeURIComponent(userId)}`,
    options,
  );
}

// ---------------------------------------------------------------------------
// Requirements
// ---------------------------------------------------------------------------

export function getRequirementMetadata(options?: ApiRequestOptions) {
  return apiGet<RequirementMetadata>('/api/requirements/metadata', options);
}

export function getRequirements(
  filters: RequirementFilters = {},
  options?: ApiRequestOptions,
): Promise<Requirement[]> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) query.set(key, value);
  }

  const queryString = query.toString();
  const suffix = queryString ? `?${queryString}` : '';
  return apiGet<Requirement[]>(`/api/requirements${suffix}`, options);
}

export interface RequirementUpsertInput {
  title: string;
  description?: string;
  category: string;
  eventType?: string;
  city: string;
  venue?: string;
  eventStartTime: string;
  eventEndTime?: string | null;
  budget?: number | null;
  requiredServices?: string[];
  tags?: string[];
}

export function createRequirement(
  input: RequirementUpsertInput,
  options?: ApiRequestOptions,
): Promise<Requirement> {
  return apiPost<Requirement>('/api/requirements', input, options);
}

export function updateRequirement(
  requirementId: string,
  input: Partial<RequirementUpsertInput>,
  options?: ApiRequestOptions,
): Promise<Requirement> {
  return apiPatch<Requirement>(
    `/api/requirements/${encodeURIComponent(requirementId)}`,
    input,
    options,
  );
}

export function getRequirement(
  requirementId: string,
  options?: ApiRequestOptions,
): Promise<Requirement> {
  return apiGet<Requirement>(
    `/api/requirements/${encodeURIComponent(requirementId)}`,
    options,
  );
}

export function getRequirementProposals(
  requirementId: string,
  options?: ApiRequestOptions,
): Promise<Proposal[]> {
  return apiGet<Proposal[]>(
    `/api/requirements/${encodeURIComponent(requirementId)}/proposals`,
    options,
  );
}

export function getRequirementHistory(
  requirementId: string,
  options?: ApiRequestOptions,
): Promise<BookingHistory[]> {
  return apiGet<BookingHistory[]>(
    `/api/requirements/${encodeURIComponent(requirementId)}/history`,
    options,
  );
}

// ---------------------------------------------------------------------------
// Proposals
// ---------------------------------------------------------------------------

export function submitProposal(
  requirementId: string,
  input: {
    quoteAmount: number;
    description?: string;
    notes?: string;
    services?: string[];
    availability?: string;
  },
  options?: ApiRequestOptions,
): Promise<Proposal> {
  return apiPost<Proposal>(
    `/api/requirements/${encodeURIComponent(requirementId)}/proposals`,
    input,
    options,
  );
}

export function updateProposal(
  proposalId: string,
  input: {
    quoteAmount?: number;
    description?: string;
    services?: string[];
    availability?: string;
  },
  options?: ApiRequestOptions,
): Promise<Proposal> {
  return apiPatch<Proposal>(
    `/api/proposals/${encodeURIComponent(proposalId)}`,
    input,
    options,
  );
}

export function withdrawProposal(
  proposalId: string,
  reason: string,
  options?: ApiRequestOptions,
): Promise<Proposal> {
  return apiPost<Proposal>(
    `/api/proposals/${encodeURIComponent(proposalId)}/withdraw`,
    { reason },
    options,
  );
}

export function getMyProposals(options?: ApiRequestOptions): Promise<Proposal[]> {
  return apiGet<Proposal[]>('/api/proposals/my', options);
}

export function getAllProposals(options?: ApiRequestOptions): Promise<Proposal[]> {
  return apiGet<Proposal[]>('/api/proposals', options);
}

// ---------------------------------------------------------------------------
// Bookings & Two-Party Cancellation Workflow
// ---------------------------------------------------------------------------

export function getBookings(
  filters: { status?: string; requirementId?: string } = {},
  options?: ApiRequestOptions,
): Promise<Booking[]> {
  const query = new URLSearchParams();
  if (filters.status) query.set('status', filters.status);
  if (filters.requirementId) query.set('requirementId', filters.requirementId);
  const qs = query.toString();
  return apiGet<Booking[]>(`/api/bookings${qs ? `?${qs}` : ''}`, options);
}

export function getBooking(
  bookingId: string,
  options?: ApiRequestOptions,
): Promise<Booking> {
  return apiGet<Booking>(`/api/bookings/${encodeURIComponent(bookingId)}`, options);
}

export function selectInitialProfessional(
  requirementId: string,
  proposalId: string,
  options?: ApiRequestOptions,
) {
  return apiPost<{
    requirementId: string;
    requirementStatus: string;
    reassignmentCount: number;
    booking: Booking;
    proposal: Proposal;
  }>(
    `/api/requirements/${encodeURIComponent(requirementId)}/book`,
    { proposalId },
    options,
  );
}

export function reassignRequirementBooking(
  requirementId: string,
  proposalId: string,
  options?: ApiRequestOptions,
) {
  return apiPost<{
    requirementId: string;
    requirementStatus: string;
    reassignmentCount: number;
    booking: Booking;
    proposal: Proposal;
  }>(
    `/api/requirements/${encodeURIComponent(requirementId)}/reassign`,
    { proposalId },
    options,
  );
}

export function requestBookingCancellation(
  bookingId: string,
  input: { reason: string; explanation?: string },
  options?: ApiRequestOptions,
) {
  return apiPost<{
    cancellationRequest: CancellationRequest;
    booking: Booking;
    requirementStatus: string;
  }>(
    `/api/bookings/${encodeURIComponent(bookingId)}/cancellation-requests`,
    input,
    options,
  );
}

export function getCancellationRequests(
  filters: { status?: string; requirementId?: string } = {},
  options?: ApiRequestOptions,
): Promise<CancellationRequest[]> {
  const query = new URLSearchParams();
  if (filters.status) query.set('status', filters.status);
  if (filters.requirementId) query.set('requirementId', filters.requirementId);
  const qs = query.toString();
  return apiGet<CancellationRequest[]>(
    `/api/cancellation-requests${qs ? `?${qs}` : ''}`,
    options,
  );
}

export function respondToCancellationRequest(
  requestId: string,
  input: { decision: 'ACCEPT' | 'REJECT'; responseReason?: string },
  options?: ApiRequestOptions,
) {
  return apiPost<{
    cancellationRequest: CancellationRequest;
    booking: Booking;
    requirementStatus: string;
  }>(
    `/api/cancellation-requests/${encodeURIComponent(requestId)}/respond`,
    input,
    options,
  );
}

// ---------------------------------------------------------------------------
// Disputes
// ---------------------------------------------------------------------------

export function getDisputes(options?: ApiRequestOptions): Promise<Dispute[]> {
  return apiGet<Dispute[]>('/api/disputes', options);
}

export function createDispute(
  input: {
    requirementId: string;
    proposalId?: string;
    category: DisputeCategory;
    subject: string;
    description: string;
  },
  options?: ApiRequestOptions,
): Promise<Dispute> {
  return apiPost<Dispute>('/api/disputes', input, options);
}

export function handleDispute(
  disputeId: string,
  input: {
    status: 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';
    resolutionNotes: string;
    resolutionAction?: string;
  },
  options?: ApiRequestOptions,
): Promise<Dispute> {
  return apiPatch<Dispute>(
    `/api/disputes/${encodeURIComponent(disputeId)}`,
    input,
    options,
  );
}

// ---------------------------------------------------------------------------
// Administration & Analytics
// ---------------------------------------------------------------------------

export function getAdminAnalytics(
  options?: ApiRequestOptions,
): Promise<AdminAnalytics> {
  return apiGet<AdminAnalytics>('/api/admin/analytics', options);
}

export function getAdminUsers(
  filters: { role?: UserRole; accountStatus?: AccountStatus } = {},
  options?: ApiRequestOptions,
): Promise<AdminUserRecord[]> {
  const query = new URLSearchParams();
  if (filters.role) query.set('role', filters.role);
  if (filters.accountStatus) query.set('accountStatus', filters.accountStatus);
  const qs = query.toString();
  return apiGet<AdminUserRecord[]>(`/api/admin/users${qs ? `?${qs}` : ''}`, options);
}

export function updateAdminUserStatus(
  userId: string,
  input: { accountStatus: AccountStatus; reason: string },
  options?: ApiRequestOptions,
) {
  return apiPatch<{ user: AdminUserRecord; auditLog: AdminAuditLog }>(
    `/api/admin/users/${encodeURIComponent(userId)}/status`,
    input,
    options,
  );
}

export function getAdminCancellations(
  options?: ApiRequestOptions,
): Promise<CancellationRecord[]> {
  return apiGet<CancellationRecord[]>('/api/admin/cancellations', options);
}

export function reviewCancellation(
  historyId: string,
  input: { reviewStatus: 'REVIEWED' | 'FLAGGED' | 'DISPUTED'; reviewNotes: string },
  options?: ApiRequestOptions,
) {
  return apiPost(
    `/api/admin/cancellations/${encodeURIComponent(historyId)}/review`,
    input,
    options,
  );
}

export function adminOverrideCancel(
  requirementId: string,
  reason: string,
  options?: ApiRequestOptions,
) {
  return apiPost(
    `/api/admin/requirements/${encodeURIComponent(requirementId)}/override-cancel`,
    { reason },
    options,
  );
}

export function adminOverrideCancelByBooking(
  bookingId: string,
  reason: string,
  options?: ApiRequestOptions,
) {
  return apiPost(
    `/api/admin/bookings/${encodeURIComponent(bookingId)}/override-cancel`,
    { reason },
    options,
  );
}

export function adminResolveCancellationRequest(
  requestId: string,
  input: { decision: 'ACCEPT' | 'REJECT'; reason: string },
  options?: ApiRequestOptions,
) {
  return apiPost(
    `/api/cancellation-requests/${encodeURIComponent(requestId)}/admin-resolve`,
    input,
    options,
  );
}

export function adminOverrideReassign(
  requirementId: string,
  proposalId: string,
  reason: string,
  options?: ApiRequestOptions,
) {
  return apiPost(
    `/api/admin/requirements/${encodeURIComponent(requirementId)}/override-reassign`,
    { proposalId, reason },
    options,
  );
}

export function adminOverrideRequirement(
  requirementId: string,
  input: { status?: string; resetReassignmentCount?: boolean; reason: string },
  options?: ApiRequestOptions,
) {
  return apiPost(
    `/api/admin/requirements/${encodeURIComponent(requirementId)}/override-status`,
    input,
    options,
  );
}

export function getAdminAuditLogs(
  options?: ApiRequestOptions,
): Promise<AdminAuditLog[]> {
  return apiGet<AdminAuditLog[]>('/api/admin/audit-logs', options);
}
