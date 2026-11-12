import {
  CheckInApiResponseDto,
  TicketData,
  TicketResponse,
  VerificationOutcomeStatus,
  VerificationResult,
  VerificationSource,
} from './models';

/**
 * Privacy-preserving ticket reference masking (Section 9):
 * Avoid storing full tokens/personal data in local history; mask references where appropriate.
 */
export function maskTicketReference(rawRef: string | undefined | null): string {
  if (!rawRef) return 'UNKNOWN';
  const trimmed = rawRef.trim();
  if (trimmed.length <= 6) return trimmed;
  const prefix = trimmed.slice(0, 4);
  const suffix = trimmed.slice(-3);
  return `${prefix}•••${suffix}`;
}

/**
 * Builds the authoritative `TicketData` request body for `POST /api/tickets/check-in`
 * from either a scanned QR payload or manually entered ticket code.
 *
 * Notice how in the existing BlacVolta ecosystem:
 * - A QR code may contain a JSON payload (`{"ticket_number":"...", "qr_code_data":"..."}`)
 *   or an opaque string token / ticket code.
 * - We populate `qr_code_data` and/or `ticket_number` cleanly without embedding attendee PII.
 */
export function buildCheckInPayload(params: {
  rawInput: string;
  source: VerificationSource;
  eventId: number;
  checkInLocation?: string;
  notes?: string;
}): { payload: TicketData; displayReference: string } | { error: string } {
  const { rawInput, source, eventId, checkInLocation, notes } = params;
  const trimmed = (rawInput || '').trim();

  if (!trimmed) {
    return { error: 'Please provide a valid ticket code or QR scan.' };
  }

  if (!eventId || isNaN(Number(eventId))) {
    return { error: 'No active event selected for verification.' };
  }

  if (source === 'MANUAL_CODE') {
    const normalizedCode = trimmed.toUpperCase();
    if (normalizedCode.length < 3 || normalizedCode.length > 128) {
      return {
        error: 'Ticket code must be between 3 and 128 characters.',
      };
    }

    return {
      displayReference: normalizedCode,
      payload: {
        ticket_number: normalizedCode,
        check_in_location: checkInLocation || 'Gate Entrance',
        notes: notes || 'Verified via manual code entry',
        event_id: Number(eventId),
      },
    };
  }

  // source === 'QR_SCAN'
  // Attempt to parse structured QR payload if JSON, otherwise send as qr_code_data & ticket_number
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const ticketNumber =
        typeof parsed.ticket_number === 'string'
          ? parsed.ticket_number.trim().toUpperCase()
          : typeof parsed.ticketCode === 'string'
          ? parsed.ticketCode.trim().toUpperCase()
          : typeof parsed.code === 'string'
          ? parsed.code.trim().toUpperCase()
          : undefined;

      const qrCodeData =
        typeof parsed.qr_code_data === 'string'
          ? parsed.qr_code_data.trim()
          : typeof parsed.qr_code === 'object' &&
            parsed.qr_code !== null &&
            typeof (parsed.qr_code as Record<string, unknown>).qr_code_data === 'string'
          ? ((parsed.qr_code as Record<string, unknown>).qr_code_data as string).trim()
          : typeof parsed.token === 'string'
          ? parsed.token.trim()
          : undefined;

      if (!ticketNumber && !qrCodeData) {
        return { error: 'QR format not recognised as a BlacVolta ticket.' };
      }

      const ref = ticketNumber || qrCodeData || 'QR-TICKET';
      return {
        displayReference: ref,
        payload: {
          ...(qrCodeData ? { qr_code_data: qrCodeData } : {}),
          ...(ticketNumber ? { ticket_number: ticketNumber } : {}),
          check_in_location: checkInLocation || 'Gate Scanner',
          notes: notes || '',
          event_id: Number(eventId),
        },
      };
    } catch {
      return { error: 'Invalid or corrupted QR code format.' };
    }
  }

  // Plain string QR payload: determine whether it looks like an opaque token or a ticket number
  const isLikelyTicketNumber = /^[A-Z0-9-_]{4,36}$/i.test(trimmed);
  return {
    displayReference: isLikelyTicketNumber ? trimmed.toUpperCase() : maskTicketReference(trimmed),
    payload: {
      qr_code_data: trimmed,
      ...(isLikelyTicketNumber ? { ticket_number: trimmed.toUpperCase() } : {}),
      check_in_location: checkInLocation || 'Gate Scanner',
      notes: notes || '',
      event_id: Number(eventId),
    },
  };
}

/**
 * Extracts a human-readable error message from a backend error payload.
 */
export function extractBackendErrorMessage(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  const obj = data as Record<string, unknown>;

  if (obj.errors && typeof obj.errors === 'object') {
    const errorsMap = obj.errors as Record<string, unknown>;
    const firstKey = Object.keys(errorsMap)[0];
    if (firstKey) {
      const fieldErrors = errorsMap[firstKey];
      if (Array.isArray(fieldErrors) && fieldErrors.length > 0) {
        const firstEntry = fieldErrors[0];
        if (typeof firstEntry === 'string') return firstEntry;
        if (
          firstEntry &&
          typeof firstEntry === 'object' &&
          typeof (firstEntry as Record<string, unknown>).message === 'string'
        ) {
          return (firstEntry as Record<string, unknown>).message as string;
        }
      }
    }
  }

  if (typeof obj.message === 'string' && obj.message.trim()) {
    return obj.message.trim();
  }
  if (typeof obj.error === 'string' && obj.error.trim()) {
    return obj.error.trim();
  }
  if (typeof obj.reason === 'string' && obj.reason.trim()) {
    return obj.reason.trim();
  }

  return null;
}

/**
 * Classifies an error reason string into one of the canonical VerificationOutcomeStatus values.
 */
export function classifyFailureReason(
  reasonText: string,
  httpStatus?: number
): { status: VerificationOutcomeStatus; title: string; message: string } {
  const lower = (reasonText || '').toLowerCase();

  if (
    lower.includes('already used') ||
    lower.includes('already checked') ||
    lower.includes('already redeemed') ||
    lower.includes('previously used') ||
    lower.includes('duplicate')
  ) {
    return {
      status: 'ALREADY_USED',
      title: 'Ticket Already Used',
      message: reasonText || 'This ticket has already been redeemed for entry.',
    };
  }

  if (
    lower.includes('another event') ||
    lower.includes('wrong event') ||
    lower.includes('different event') ||
    lower.includes('does not belong to this event') ||
    lower.includes('event mismatch')
  ) {
    return {
      status: 'WRONG_EVENT',
      title: 'Wrong Event Ticket',
      message: reasonText || 'This ticket belongs to a different event and cannot be admitted here.',
    };
  }

  if (lower.includes('cancel') || lower.includes('refund')) {
    return {
      status: 'CANCELLED_REFUNDED',
      title: 'Ticket Cancelled / Refunded',
      message: reasonText || 'This ticket has been cancelled or refunded and is no longer eligible for entry.',
    };
  }

  if (lower.includes('expir')) {
    return {
      status: 'EXPIRED',
      title: 'Ticket Expired',
      message: reasonText || 'This ticket or QR code is outside its permitted validity window.',
    };
  }

  if (
    lower.includes('event is not active') ||
    lower.includes('event not active') ||
    lower.includes('not currently accepting') ||
    lower.includes('event has not started') ||
    lower.includes('event has ended')
  ) {
    return {
      status: 'EVENT_NOT_ACTIVE',
      title: 'Event Not Active',
      message: reasonText || 'This event is not currently accepting gate check-ins.',
    };
  }

  if (httpStatus && httpStatus >= 500) {
    return {
      status: 'NETWORK_ERROR',
      title: 'Server Unavailable',
      message:
        'The ticketing server encountered an error and could not confirm this ticket. Do not admit yet — please retry.',
    };
  }

  if (httpStatus === 429) {
    return {
      status: 'NETWORK_ERROR',
      title: 'Too Many Requests',
      message: 'Scanner rate limit reached. Wait a moment and retry verification.',
    };
  }

  return {
    status: 'INVALID',
    title: 'Invalid Ticket',
    message: reasonText || 'Ticket does not exist, token is invalid, or it is not valid for this event.',
  };
}

/**
 * Authoritative response mapper for `POST /api/tickets/check-in`.
 *
 * CRITICAL BUSINESS RULE (Section 5):
 * "Only show 'Ticket accepted' after the backend confirms the verification and, where applicable,
 * atomically marks the ticket as used. A timeout or offline response is not a successful verification."
 */
export function mapCheckInResponseToResult(params: {
  responseDto: CheckInApiResponseDto | null | undefined;
  requestedEventId: number;
  fallbackReference: string;
  source: VerificationSource;
  idempotencyKey: string;
}): VerificationResult {
  const {
    responseDto,
    requestedEventId,
    fallbackReference,
    source,
    idempotencyKey,
  } = params;
  const nowIso = new Date().toISOString();

  if (!responseDto || typeof responseDto !== 'object') {
    return {
      status: 'NETWORK_ERROR',
      isAccepted: false,
      title: 'Unconfirmed Response',
      message: 'Received an empty or unrecognized response from the server. Do not admit attendee.',
      eventId: requestedEventId,
      ticketReference: fallbackReference,
      maskedTicketReference: maskTicketReference(fallbackReference),
      verifiedAt: nowIso,
      source,
      idempotencyKey,
      canRetry: true,
    };
  }

  const ticket: TicketResponse | undefined = responseDto.data;
  const ref = ticket?.ticket_number || fallbackReference;
  const maskedRef = maskTicketReference(ref);
  const tierName = ticket?.ticket_type?.name;
  const eventTitle = ticket?.event?.title;

  // If the backend explicitly returned `success: false` or omitted `data`
  if (responseDto.success === false || !ticket) {
    const backendReason =
      extractBackendErrorMessage(responseDto) || 'Ticket verification failed on the server.';
    const classified = classifyFailureReason(backendReason);

    return {
      status: classified.status,
      isAccepted: false,
      title: classified.title,
      message: classified.message,
      eventId: requestedEventId,
      eventTitle,
      ticketReference: ref,
      maskedTicketReference: maskedRef,
      ticketTierName: tierName,
      verifiedAt: nowIso,
      previouslyUsedAt: ticket?.used_at || null,
      source,
      idempotencyKey,
      canRetry: classified.status === 'NETWORK_ERROR',
    };
  }

  // Check if backend returned a ticket belonging to a different event
  const ticketEventId = ticket.event?.id ?? ticket.ticket_type?.event_id;
  if (
    typeof ticketEventId === 'number' &&
    Number(ticketEventId) !== Number(requestedEventId)
  ) {
    return {
      status: 'WRONG_EVENT',
      isAccepted: false,
      title: 'Wrong Event Ticket',
      message: ticket.event?.title
        ? `This ticket belongs to "${ticket.event.title}", not the currently selected event.`
        : 'This ticket belongs to another event.',
      eventId: requestedEventId,
      eventTitle: ticket.event?.title,
      ticketReference: ref,
      maskedTicketReference: maskedRef,
      ticketTierName: tierName,
      verifiedAt: nowIso,
      source,
      idempotencyKey,
      canRetry: false,
    };
  }

  // Check ticket status returned by backend (`cancelled`, `refunded`, `expired`)
  const ticketStatus = (ticket.status || '').toLowerCase();
  if (ticketStatus === 'cancelled' || ticketStatus === 'refunded') {
    return {
      status: 'CANCELLED_REFUNDED',
      isAccepted: false,
      title: 'Ticket Cancelled / Refunded',
      message: 'This ticket was cancelled or refunded and is not eligible for admission.',
      eventId: requestedEventId,
      eventTitle,
      ticketReference: ref,
      maskedTicketReference: maskedRef,
      ticketTierName: tierName,
      verifiedAt: nowIso,
      source,
      idempotencyKey,
      canRetry: false,
    };
  }

  if (ticketStatus === 'expired') {
    return {
      status: 'EXPIRED',
      isAccepted: false,
      title: 'Ticket Expired',
      message: 'This ticket has expired and is outside its permitted validity window.',
      eventId: requestedEventId,
      eventTitle,
      ticketReference: ref,
      maskedTicketReference: maskedRef,
      ticketTierName: tierName,
      verifiedAt: nowIso,
      source,
      idempotencyKey,
      canRetry: false,
    };
  }

  // Check if backend flagged ticket as already used prior to this check-in
  // Note: In BlacVolta's check-in response, `ticket.is_used === true` or `already_used === true`
  // or message containing "already used" indicates duplicate redemption.
  const backendMsg = (responseDto.message || '').toLowerCase();
  if (
    responseDto.data?.already_used === true ||
    backendMsg.includes('already used') ||
    backendMsg.includes('already checked') ||
    ticket.is_used === true
  ) {
    return {
      status: 'ALREADY_USED',
      isAccepted: false,
      title: 'Ticket Already Used',
      message: responseDto.message?.toLowerCase().includes('already')
        ? responseDto.message
        : 'This ticket was previously redeemed and cannot be used again.',
      eventId: requestedEventId,
      eventTitle,
      ticketReference: ref,
      maskedTicketReference: maskedRef,
      ticketTierName: tierName,
      verifiedAt: nowIso,
      previouslyUsedAt:
        responseDto.data?.previously_used_at || ticket.used_at || null,
      source,
      idempotencyKey,
      canRetry: false,
    };
  }

  if (ticketStatus && ticketStatus !== 'active') {
    return {
      status: 'INVALID',
      isAccepted: false,
      title: 'Ticket Not Active',
      message: `Ticket status is "${ticket.status}" and cannot be admitted.`,
      eventId: requestedEventId,
      eventTitle,
      ticketReference: ref,
      maskedTicketReference: maskedRef,
      ticketTierName: tierName,
      verifiedAt: nowIso,
      source,
      idempotencyKey,
      canRetry: false,
    };
  }

  if (ticket.qr_code && ticket.qr_code.is_active === false) {
    return {
      status: 'EXPIRED',
      isAccepted: false,
      title: 'QR Code Inactive',
      message: 'The QR code for this ticket is inactive or has expired.',
      eventId: requestedEventId,
      eventTitle,
      ticketReference: ref,
      maskedTicketReference: maskedRef,
      ticketTierName: tierName,
      verifiedAt: nowIso,
      source,
      idempotencyKey,
      canRetry: false,
    };
  }

  if (ticket.ticket_type && ticket.ticket_type.is_active === false) {
    return {
      status: 'EVENT_NOT_ACTIVE',
      isAccepted: false,
      title: 'Ticket Tier Inactive',
      message: 'This ticket tier is not currently active for admission.',
      eventId: requestedEventId,
      eventTitle,
      ticketReference: ref,
      maskedTicketReference: maskedRef,
      ticketTierName: tierName,
      verifiedAt: nowIso,
      source,
      idempotencyKey,
      canRetry: false,
    };
  }

  // Confirmed valid and admitted by the backend
  return {
    status: 'ACCEPTED',
    isAccepted: true,
    title: 'Ticket Accepted',
    message: responseDto.message || 'Valid ticket confirmed and checked in for entry.',
    eventId: requestedEventId,
    eventTitle,
    ticketReference: ref,
    maskedTicketReference: maskedRef,
    ticketTierName: tierName,
    verifiedAt: nowIso,
    previouslyUsedAt: null,
    source,
    idempotencyKey,
    canRetry: false,
  };
}

/**
 * Maps network, timeout, or HTTP error exceptions from `POST /api/tickets/check-in`
 * into an unmistakable non-accepted `VerificationResult`.
 */
export function mapCheckInErrorToResult(params: {
  error: unknown;
  requestedEventId: number;
  fallbackReference: string;
  source: VerificationSource;
  idempotencyKey: string;
  isOffline?: boolean;
}): VerificationResult {
  const {
    error,
    requestedEventId,
    fallbackReference,
    source,
    idempotencyKey,
    isOffline,
  } = params;
  const nowIso = new Date().toISOString();
  const maskedRef = maskTicketReference(fallbackReference);

  if (isOffline) {
    return {
      status: 'NETWORK_ERROR',
      isAccepted: false,
      title: 'Offline — Verification Unconfirmed',
      message:
        'No internet connection. Ticket cannot be verified offline. Do not admit until confirmed by the server.',
      eventId: requestedEventId,
      ticketReference: fallbackReference,
      maskedTicketReference: maskedRef,
      verifiedAt: nowIso,
      source,
      idempotencyKey,
      canRetry: true,
    };
  }

  // Inspect Axios-like error object without coupling domain to Axios internals
  const errObj = error as {
    code?: string;
    message?: string;
    response?: {
      status?: number;
      data?: Record<string, unknown>;
    };
  } | null;

  const isTimeout =
    errObj?.code === 'ECONNABORTED' ||
    errObj?.code === 'ETIMEDOUT' ||
    (errObj?.message || '').toLowerCase().includes('timeout');

  const isNetworkErr =
    errObj?.code === 'ERR_NETWORK' ||
    !errObj?.response ||
    (errObj?.message || '').toLowerCase().includes('network error');

  if (isTimeout || isNetworkErr) {
    return {
      status: 'NETWORK_ERROR',
      isAccepted: false,
      title: isTimeout ? 'Request Timed Out' : 'Network Error',
      message: isTimeout
        ? 'The server took too long to respond. Verification is unconfirmed — do not admit yet. Tap Retry to verify safely.'
        : 'Could not reach the BlacVolta verification server. Check your connection and retry.',
      eventId: requestedEventId,
      ticketReference: fallbackReference,
      maskedTicketReference: maskedRef,
      verifiedAt: nowIso,
      source,
      idempotencyKey,
      canRetry: true,
    };
  }

  const httpStatus = errObj.response?.status;
  const responseData = errObj.response?.data;
  const backendMessage = extractBackendErrorMessage(responseData);

  // Extract ticket reference or prior-use timestamp if provided in error body
  const nestedTicket = (responseData?.data || responseData?.ticket) as
    | Partial<TicketResponse>
    | undefined;
  const previouslyUsedAt =
    (responseData?.previously_used_at as string | undefined) ||
    nestedTicket?.used_at ||
    null;

  const classified = classifyFailureReason(
    backendMessage || errObj.message || 'Verification rejected by server.',
    httpStatus
  );

  return {
    status: classified.status,
    isAccepted: false,
    title: classified.title,
    message: classified.message,
    eventId: requestedEventId,
    eventTitle: nestedTicket?.event?.title,
    ticketReference: nestedTicket?.ticket_number || fallbackReference,
    maskedTicketReference: maskTicketReference(
      nestedTicket?.ticket_number || fallbackReference
    ),
    ticketTierName: nestedTicket?.ticket_type?.name,
    verifiedAt: nowIso,
    previouslyUsedAt,
    source,
    idempotencyKey,
    canRetry: classified.status === 'NETWORK_ERROR',
  };
}

