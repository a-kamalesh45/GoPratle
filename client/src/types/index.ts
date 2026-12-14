export type UserRole = 'ADMIN' | 'CLIENT';

export type RequirementStatus = 'OPEN' | 'BOOKED' | 'COMPLETED';

export type ProposalStatus = 'ACTIVE' | 'BOOKED' | 'CANCELLED' | 'REPLACED';

export type BookingAction = 'BOOKED' | 'CANCELLED' | 'REPLACED';

export interface Proposal {
  _id: string;
  requirementId: string;
  professionalName: string;
  quoteAmount: number;
  status: ProposalStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface Requirement {
  _id: string;
  title: string;
  category: string;
  city: string;
  eventStartTime: string;
  status: RequirementStatus;
  totalProposalCount: number;
  currentlyBookedProfessional: string | null;
  currentlyBookedQuoteAmount: number | null;
  remainingActiveProposalCount: number;
  reassignmentCount: number;
  maxReassignmentCount: number;
  proposals?: Proposal[];
  remainingActiveProposals?: Proposal[];
}

export interface BookingHistory {
  _id: string;
  professionalName: string;
  quoteAmount: number | null;
  proposalId: string;
  action: BookingAction;
  reason: string | null;
  performedBy: string | null;
  createdAt: string;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  message?: string;
}

export interface ApiFailure {
  success: false;
  message: string;
}

export interface RequirementFilters {
  city?: string;
  category?: string;
  status?: RequirementStatus;
}