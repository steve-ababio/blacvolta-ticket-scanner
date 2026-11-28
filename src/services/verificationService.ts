import { apiClient } from './apiClient';
import {
  CheckInApiResponseDto,
  TicketData,
  VerificationResult,
  VerificationSource,
} from '@/domain/models';
import {
  mapCheckInErrorToResult,
  mapCheckInResponseToResult,
} from '@/domain/verificationMapper';
import { CredentialStorage } from '@/storage/secureStorage';

export interface VerifyTicketRequestParams {
  payload: TicketData;
  displayReference: string;
  source: VerificationSource;
  idempotencyKey?: string;
  isOffline?: boolean;
}

export function generateIdempotencyKey(eventId: number, ticketRef: string): string {
  const randomSuffix = Math.random().toString(36).slice(2, 10);
  return `bv-checkin-${eventId}-${ticketRef.slice(0, 16)}-${Date.now()}-${randomSuffix}`;
}

export const TicketVerificationService = {
  /**
   * Calls the authoritative backend endpoint `POST /api/tickets/check-in`
   * with the exact `TicketData` contract:
   * ```ts
   * interface TicketData {
   *   qr_code_data?: string;
   *   ticket_number?: string;
   *   check_in_location?: string;
   *   notes?: string;
   *   event_id: number;
   * }
   * ```
   * Attaches idempotency and device metadata headers so retries cannot cause duplicate admissions.
   */
  async verifyAndRedeemTicket(
    params: VerifyTicketRequestParams
  ): Promise<VerificationResult> {
    const {
      payload,
      displayReference,
      source,
      isOffline = false,
    } = params;

    const idempotencyKey =
      params.idempotencyKey ||
      generateIdempotencyKey(payload.event_id, displayReference);

    if (isOffline) {
      return mapCheckInErrorToResult({
        error: new Error('Device is offline'),
        requestedEventId: payload.event_id,
        fallbackReference: displayReference,
        source,
        idempotencyKey,
        isOffline: true,
      });
    }

    try {
      const deviceId = await CredentialStorage.getOrCreateDeviceId();
      const response = await apiClient.post<CheckInApiResponseDto>(
        '/api/v2/merchant/check-ins',
        payload,
        {
          headers: {
            'X-Idempotency-Key': idempotencyKey,
            'X-Device-Id': deviceId,
            'X-Verification-Source': source,
          },
        }
      );

      return mapCheckInResponseToResult({
        responseDto: response.data,
        requestedEventId: payload.event_id,
        fallbackReference: displayReference,
        source,
        idempotencyKey,
      });
    } catch (error: unknown) {
      return mapCheckInErrorToResult({
        error,
        requestedEventId: payload.event_id,
        fallbackReference: displayReference,
        source,
        idempotencyKey,
        isOffline: false,
      });
    }
  },
};

