import type {
  ApiFailure,
  ApiSuccess,
  BookingHistory,
  Proposal,
  Requirement,
  RequirementFilters,
} from '@/types';

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface ApiRequestOptions extends Omit<RequestInit, 'method' | 'body'> {
  token?: string;
}

function getRoleToken() {
  if (typeof window === 'undefined') {
    return undefined;
  }

  return window.localStorage.getItem('event-booking-demo-role') === 'CLIENT'
    ? 'client-token'
    : 'admin-token';
}

async function request<T>(
  path: string,
  method: 'GET' | 'POST',
  options: ApiRequestOptions = {},
  body?: unknown,
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');

  if (body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  const token = options.token || getRoleToken();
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