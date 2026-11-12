/**
 * Authoritative Domain Models & Backend DTOs
 * Aligned with BlacVolta Ticketing Backend (https://api.blacvolta.com)
 * and the Product Requirements specification.
 */

export type UserRole = 'admin' | 'merchant' | 'staff' | 'user' | '';

export type AccountStatus = 'active' | 'disabled' | 'suspended' | 'unauthorized';

export interface AuthUser {
  id: number | string;
  firstName: string;
  lastName?: string;
  email?: string;
  username?: string;
  role: UserRole;
  userType: UserRole;
  roles?: string[];
  isEmailVerified?: boolean;
  merchantName?: string;
  status?: AccountStatus;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginResponseDto {
  success?: boolean;
  message?: string;
  data?: {
    user?: {
      id: number | string;
      firstName?: string;
      first_name?: string;
      lastName?: string;
      last_name?: string;
      email?: string;
      username?: string;
      role?: string;
      userType?: string;
      user_type?: string;
      roles?: string[];
      isEmailVerified?: boolean;
      is_email_verified?: boolean;
      merchant_name?: string;
      merchantName?: string;
      status?: string;
      is_active?: boolean;
      is_suspended?: boolean;
    };
    tokens?: {
      accessToken: string;
      refreshToken: string;
    };
    accessToken?: string;
    refreshToken?: string;
  };
}

export type EventBackendStatus = 'draft' | 'published' | 'archived' | 'cancelled' | 'paused';
export type EventLifecycleFilter = 'all' | 'ongoing' | 'upcoming' | 'completed';
export type EventOperationalState = 'ongoing' | 'upcoming' | 'completed' | 'cancelled' | 'paused';

export type TicketSaleStatus = 'On Sale' | 'Sold Out' | 'Paused' | string;
export type TicketPricingType = 'Free' | 'Paid' | string;

export interface EventCreator {
  id: number;
  first_name: string;
  last_name: string;
  username: string | null;
  avatar: string | null;
}

export interface EventLocation {
  id?: number;
  event_id?: number;
  name: string;
  address_line_1?: string;
  address_line_2?: string | null;
  city?: string;
  state?: string | null;
  postal_code?: string | null;
  country?: string;
  latitude?: number | null;
  longitude?: number | null;
  formatted_address?: string | null;
  venue_type?: 'indoor' | 'outdoor' | string;
  capacity?: number | null;
}

export interface EventTicketTier {
  id: string | number;
  name: string;
  description?: string;
  price: number | string;
  currency: string;
  quantity_total: number;
  quantity_sold: number;
  quantity_available: number;
  checked_in_count?: number;
  status: TicketSaleStatus;
  sku?: string;
  sale_start_date?: string | null;
  sale_end_date?: string | null;
}

export interface BvEvent {
  id: number;
  creator_id?: number;
  title: string;
  description?: string;
  short_description?: string;
  slug?: string;
  status: EventBackendStatus;
  event_type?: string;
  start_date: string; // ISO string
  end_date: string;   // ISO string
  timezone?: string;
  is_all_day?: boolean;
  max_attendees?: number | null;
  featured_image_url?: string | null;
  banner_image_url?: string | null;
  creator?: EventCreator;
  location?: EventLocation | null;
  tickets?: EventTicketTier[];
  ticket_type?: TicketPricingType;
  venue?: string;
  category?: string;
  checked_in_count?: number;
  total_tickets_sold?: number;
}

/**
 * Exact backend check-in contract requested for POST /api/tickets/check-in
 */
export interface TicketData {
  qr_code_data?: string;
  ticket_number?: string;
  check_in_location?: string;
  notes?: string;
  event_id: number;
}

export type VerificationSource = 'QR_SCAN' | 'MANUAL_CODE';

export interface TicketTypeResponse {
  id: number;
  event_id: number;
  name: string;
  description?: string;
  price: string;
  currency: string;
  capacity?: number;
  available_count?: number;
  is_active: boolean;
  sale_start_date?: string;
  sale_end_date?: string;
}

export interface EventSummary {
  id: number;
  title: string;
  start_date: string;
  end_date: string;
}

export interface QrCodeResponse {
  qr_code_data: string;
  expires_at: string;
  is_active: boolean;
}

export interface TicketResponse {
  id: number;
  ticket_type_id: number;
  user_id: number;
  purchase_id: number;
  ticket_number: string;
  status: 'active' | 'cancelled' | 'expired' | 'refunded' | 'used' | string;
  is_used: boolean;
  used_at: string | null;
  validated_by_user_id: number | null;
  check_in_location: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  ticket_type?: TicketTypeResponse;
  event?: EventSummary;
  qr_code?: QrCodeResponse;
}

export interface CheckInApiResponseDto {
  success?: boolean;
  status?: string;
  message?: string;
  error?: string;
  errors?: Record<string, Array<{ message: string }> | string[]>;
  data?: TicketResponse & {
    already_used?: boolean;
    previously_used_at?: string | null;
  };
}

/**
 * Canonical verification outcomes defined by Section 5 of the Product Requirements.
 * Note: The mobile app NEVER marks a ticket as ACCEPTED unless the backend confirms redemption.
 */
export type VerificationOutcomeStatus =
  | 'ACCEPTED'
  | 'ALREADY_USED'
  | 'INVALID'
  | 'WRONG_EVENT'
  | 'EXPIRED'
  | 'CANCELLED_REFUNDED'
  | 'EVENT_NOT_ACTIVE'
  | 'NETWORK_ERROR';

export interface VerificationResult {
  status: VerificationOutcomeStatus;
  isAccepted: boolean;
  title: string;
  message: string;
  eventId: number;
  eventTitle?: string;
  ticketReference: string;
  maskedTicketReference: string;
  ticketTierName?: string;
  verifiedAt: string; // ISO-8601
  previouslyUsedAt?: string | null;
  source: VerificationSource;
  idempotencyKey: string;
  canRetry: boolean;
}

export interface VerificationHistoryItem {
  id: string;
  eventId: number;
  eventTitle: string;
  maskedTicketReference: string;
  ticketTierName?: string;
  status: VerificationOutcomeStatus;
  title: string;
  message: string;
  source: VerificationSource;
  verifiedAt: string;
  staffName: string;
  location?: string;
}

