export type UserRole = 'CLIENT' | 'PROFESSIONAL' | 'ADMIN';

export type AccountStatus = 'ACTIVE' | 'SUSPENDED';

export type AvailabilityStatus = 'AVAILABLE' | 'LIMITED' | 'UNAVAILABLE';

export type RequirementStatus = 'OPEN' | 'BOOKED' | 'COMPLETED' | 'CANCELLED';

export type ProposalStatus = 'ACTIVE' | 'BOOKED' | 'CANCELLED' | 'REPLACED';

export type BookingStatus = 'BOOKED' | 'CANCELLED' | 'REPLACED';

export type BookingAction = 'BOOKED' | 'CANCELLED' | 'REPLACED';

export type CancellationRequestStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';

export type DisputeStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';

export type DisputeCategory =
  | 'LATE_CANCELLATION'
  | 'NO_SHOW'
  | 'PRICING_DISPUTE'
  | 'SERVICE_QUALITY'
  | 'POLICY_OVERRIDE'
  | 'OTHER';

export interface UserAccount {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  accountStatus?: AccountStatus;
  city?: string;
  phone?: string;
  createdAt?: string;
}

export interface DemoAccountOption {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  city?: string;
}

export interface PortfolioItem {
  title: string;
  category?: string;
  city?: string;
  year?: number;
  description?: string;
}

export interface ProfessionalProfile {
  userId: string;
  name?: string;
  city?: string;
  accountStatus?: AccountStatus;
  headline: string;
  bio: string;
  serviceCategories: string[];
  skills: string[];
  serviceLocations: string[];
  portfolio: PortfolioItem[];
  availability: AvailabilityStatus;
  rating: number;
  completedEventsCount: number;
  yearsExperience?: number;
}

export interface BudgetRange {
  label: string;
  min: number;
  max: number;
  suggested: number;
}

export interface RequirementMetadata {
  categories: string[];
  eventTypes: string[];
  cities: string[];
  services: string[];
  tags: string[];
  budgetRanges: BudgetRange[];
}

export interface Proposal {
  _id: string;
  requirementId: string;
  professionalId?: string;
  professionalName: string;
  quoteAmount: number;
  description?: string;
  notes?: string;
  services?: string[];
  availability?: string;
  status: ProposalStatus;
  cancellationReason?: string | null;
  cancelledBy?: string | null;
  cancelledByRole?: string | null;
  cancelledAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  professionalProfile?: ProfessionalProfile | null;
  requirement?: {
    _id: string;
    title: string;
    category: string;
    eventType?: string;
    city: string;
    venue?: string;
    eventStartTime: string;
    eventEndTime?: string | null;
    budget?: number | null;
    status: RequirementStatus;
    clientId?: string;
    clientName?: string;
    reassignmentCount?: number;
    requiredServices?: string[];
    tags?: string[];
  } | null;
}

export interface Booking {
  _id: string;
  requirementId: string | null;
  proposalId: string | null;
  clientId: string;
  clientName?: string;
  professionalId: string;
  professionalName: string;
  quoteAmount: number;
  status: BookingStatus;
  previousBookingId?: string | null;
  reassignmentNumber: number;
  cancellationReason?: string | null;
  cancelledBy?: string | null;
  cancelledByRole?: UserRole | null;
  cancelledAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  requirement?: {
    _id: string;
    title: string;
    category: string;
    eventType?: string;
    city: string;
    venue?: string;
    eventStartTime: string;
    eventEndTime?: string | null;
    budget?: number | null;
    status: RequirementStatus;
    clientId?: string;
    clientName?: string;
    reassignmentCount?: number;
  } | null;
  proposal?: Proposal | null;
  previousBooking?: {
    _id: string;
    professionalName: string;
    quoteAmount: number;
    status: BookingStatus;
    cancelledAt?: string | null;
    cancellationReason?: string | null;
    reassignmentNumber: number;
  } | null;
  pendingCancellationRequest?: CancellationRequest | null;
  cancellationRequests?: CancellationRequest[];
  chain?: Booking[];
}

export interface CancellationRequest {
  _id: string;
  bookingId: string | null;
  requirementId: string | null;
  proposalId: string;
  requestedBy: string;
  requestedByName: string;
  requestedByRole: UserRole;
  respondedBy?: string | null;
  respondedByName?: string | null;
  reason: string;
  explanation?: string;
  responseReason?: string;
  status: CancellationRequestStatus;
  createdAt: string;
  respondedAt?: string | null;
  resolvedByAdmin?: string | null;
  resolvedByAdminName?: string | null;
  adminReason?: string | null;
  booking?: {
    _id: string;
    clientId: string;
    clientName?: string;
    professionalId: string;
    professionalName: string;
    quoteAmount: number;
    status: BookingStatus;
    reassignmentNumber: number;
  } | null;
  requirement?: {
    _id: string;
    title: string;
    category: string;
    city: string;
    eventStartTime: string;
    status: RequirementStatus;
    clientId?: string;
    clientName?: string;
    reassignmentCount?: number;
  } | null;
}

export interface Requirement {
  _id: string;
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
  clientId?: string;
  clientName?: string;
  status: RequirementStatus;
  bookingCount?: number;
  totalProposalCount: number;
  currentlyBookedProfessional: string | null;
  currentlyBookedProfessionalId?: string | null;
  currentlyBookedQuoteAmount: number | null;
  remainingActiveProposalCount: number;
  reassignmentCount: number;
  maxReassignmentCount: number;
  proposals?: Proposal[];
  remainingActiveProposals?: Proposal[];
  myProposal?: Proposal | null;
  activeBooking?: Booking | null;
  pendingCancellationRequest?: CancellationRequest | null;
  bookings?: Booking[];
  cancellationRequests?: CancellationRequest[];
  matchScore?: number;
  matchedCriteria?: string[];
  isProfileMatch?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface BookingHistory {
  _id: string;
  professionalId?: string | null;
  professionalName: string;
  quoteAmount: number | null;
  proposalId: string;
  action: BookingAction;
  bookingType?: string | null;
  reason: string | null;
  performedBy: string | null;
  performedByRole?: string | null;
  performedByName?: string | null;
  isOverride?: boolean;
  lateCancellation?: boolean;
  createdAt: string;
}

export interface Dispute {
  _id: string;
  requirementId: {
    _id: string;
    title: string;
    category: string;
    city: string;
    eventStartTime: string;
    status: RequirementStatus;
    clientId?: string;
    clientName?: string;
  };
  proposalId?: {
    _id: string;
    professionalId?: string;
    professionalName: string;
    quoteAmount: number;
    status: ProposalStatus;
  } | null;
  bookingHistoryId?: string | null;
  raisedBy: string;
  raisedByName: string;
  raisedByRole: UserRole;
  category: DisputeCategory;
  subject: string;
  description: string;
  status: DisputeStatus;
  resolutionNotes?: string;
  resolutionAction?: string;
  handledBy?: string | null;
  handledByName?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface CancellationReview {
  _id: string;
  bookingHistoryId: string;
  requirementId: string;
  reviewStatus: 'REVIEWED' | 'FLAGGED' | 'DISPUTED';
  reviewNotes: string;
  reviewedBy: string;
  reviewedByName: string;
  reviewedAt: string;
}

export interface CancellationRecord {
  _id: string;
  requirementId: string;
  proposalId: string;
  professionalName: string;
  quoteAmount: number;
  action: BookingAction;
  bookingType?: string | null;
  reason: string;
  performedBy: string | null;
  performedByRole?: string | null;
  performedByName?: string | null;
  isOverride?: boolean;
  lateCancellation?: boolean;
  createdAt: string;
  requirement?: {
    _id: string;
    title: string;
    category: string;
    city: string;
    eventStartTime: string;
    status: RequirementStatus;
    clientName?: string;
  };
  review?: CancellationReview;
}

export interface AdminAuditLog {
  _id: string;
  actorId?: string;
  actorRole?: string;
  actorName?: string;
  adminId: string;
  adminName: string;
  action: string;
  entityType?: string;
  entityId?: string | null;
  previousState?: Record<string, unknown> | null;
  newState?: Record<string, unknown> | null;
  requirementId?: {
    _id: string;
    title: string;
    category: string;
    city: string;
    status: RequirementStatus;
  } | null;
  proposalId?: string | null;
  disputeId?: string | null;
  bookingHistoryId?: string | null;
  reason: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface AdminAnalytics {
  summary: {
    totalClients: number;
    totalProfessionals: number;
    totalRequirements: number;
    openRequirements: number;
    bookedRequirements: number;
    completedRequirements: number;
    totalProposals: number;
    activeProposals: number;
    bookedProposals: number;
    totalBookings: number;
    confirmedBookings: number;
    cancelledBookings: number;
    totalReassignments: number;
    pendingCancellationRequests: number;
    pendingDisputes: number;
    proposalConversionRate: number;
    cancellationRate: number;
  };
  charts: {
    eventsOverTime: { period: string; events: number; booked: number }[];
    reassignmentTrends: { period: string; reassignments: number }[];
    popularCategories: { category: string; count: number; booked: number }[];
    activeCities: { city: string; count: number; booked: number }[];
    professionalActivity: {
      professionalId: string;
      professionalName: string;
      proposalsSubmitted: number;
      bookedCount: number;
      cancelledCount: number;
      totalQuotedValue: number;
      rating: number;
      availability: AvailabilityStatus;
    }[];
  };
}

export interface AdminUserRecord {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
  city: string;
  phone: string;
  createdAt: string;
  professionalProfile: ProfessionalProfile | null;
  metrics: {
    requirementsCreated: number;
    proposalsSubmitted: number;
    activeBookings: number;
  };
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
  tag?: string;
}
