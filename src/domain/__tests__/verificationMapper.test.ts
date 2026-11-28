import {
  buildCheckInPayload,
  mapCheckInErrorToResult,
  mapCheckInResponseToResult,
  maskTicketReference,
} from '../verificationMapper';
import { CheckInApiResponseDto } from '../models';

describe('verificationMapper — Authoritative Backend Ticket Verification Rules', () => {
  const baseEventId = 42;
  const idempotencyKey = 'idem-test-123';

  describe('maskTicketReference', () => {
    it('masks middle characters of long ticket references to protect privacy', () => {
      expect(maskTicketReference('BV-2026-998877')).toBe('BV-2•••877');
    });

    it('returns short references unchanged', () => {
      expect(maskTicketReference('BV12')).toBe('BV12');
    });
  });

  describe('buildCheckInPayload', () => {
    it('trims accidental spaces and normalizes manual ticket codes to uppercase for /api/tickets/check-in', () => {
      const res = buildCheckInPayload({
        rawInput: '  bv-ticket-101  ',
        source: 'MANUAL_CODE',
        eventId: baseEventId,
        checkInLocation: 'VIP Gate',
      });

      expect('payload' in res).toBe(true);
      if ('payload' in res) {
        expect(res.payload).toEqual({
          ticket_number: 'BV-TICKET-101',
          check_in_location: 'VIP Gate',
          notes: 'Verified via manual code entry',
          event_id: 42,
        });
      }
    });

    it('extracts ticket_number and qr_code_data from JSON QR payloads without embedding attendee PII', () => {
      const qrJson = JSON.stringify({
        ticket_number: 'bv-9001',
        qr_code_data: 'signed-token-xyz',
        attendee_name: 'Ignored Personal Data',
      });

      const res = buildCheckInPayload({
        rawInput: qrJson,
        source: 'QR_SCAN',
        eventId: baseEventId,
      });

      expect('payload' in res).toBe(true);
      if ('payload' in res) {
        expect(res.payload).toEqual({
          qr_code_data: 'signed-token-xyz',
          ticket_number: 'BV-9001',
          check_in_location: 'Gate Scanner',
          notes: '',
          event_id: 42,
        });
        expect((res.payload as unknown as Record<string, unknown>).attendee_name).toBeUndefined();
      }
    });

    it('rejects empty or invalid JSON QR payloads', () => {
      const emptyRes = buildCheckInPayload({
        rawInput: '   ',
        source: 'MANUAL_CODE',
        eventId: baseEventId,
      });
      expect('error' in emptyRes).toBe(true);

      const corruptedQr = buildCheckInPayload({
        rawInput: '{invalid-json}',
        source: 'QR_SCAN',
        eventId: baseEventId,
      });
      expect('error' in corruptedQr).toBe(true);
    });
  });

  describe('mapCheckInResponseToResult', () => {
    const validTicketDto: CheckInApiResponseDto = {
      success: true,
      message: 'Ticket checked in successfully',
      data: {
        id: 1,
        ticket_type_id: 10,
        user_id: 99,
        purchase_id: 500,
        ticket_number: 'BV-2026-0001',
        status: 'active',
        is_used: false,
        used_at: null,
        validated_by_user_id: 5,
        check_in_location: 'Main Gate',
        notes: null,
        created_at: '2026-11-01T10:00:00Z',
        updated_at: '2026-11-11T14:00:00Z',
        ticket_type: {
          id: 10,
          event_id: baseEventId,
          name: 'VIP All Access',
          price: '250.00',
          currency: 'GHS',
          is_active: true,
        },
        event: {
          id: baseEventId,
          title: 'BlacVolta Nightlife Summit',
          start_date: '2026-11-11T10:00:00Z',
          end_date: '2026-11-12T04:00:00Z',
        },
        qr_code: {
          qr_code_data: 'opaque-qr-1',
          expires_at: '2026-11-12T05:00:00Z',
          is_active: true,
        },
      },
    };

    it('maps an authoritative backend check-in confirmation to ACCEPTED', () => {
      const result = mapCheckInResponseToResult({
        responseDto: validTicketDto,
        requestedEventId: baseEventId,
        fallbackReference: 'BV-2026-0001',
        source: 'QR_SCAN',
        idempotencyKey,
      });

      expect(result.status).toBe('ACCEPTED');
      expect(result.isAccepted).toBe(true);
      expect(result.ticketReference).toBe('BV-2026-0001');
      expect(result.ticketTierName).toBe('VIP All Access');
    });

    it('maps a previously redeemed ticket to ALREADY_USED and preserves used_at', () => {
      const usedDto: CheckInApiResponseDto = {
        ...validTicketDto,
        data: {
          ...validTicketDto.data!,
          is_used: true,
          used_at: '2026-11-11T12:30:00Z',
        },
      };

      const result = mapCheckInResponseToResult({
        responseDto: usedDto,
        requestedEventId: baseEventId,
        fallbackReference: 'BV-2026-0001',
        source: 'QR_SCAN',
        idempotencyKey,
      });

      expect(result.status).toBe('ALREADY_USED');
      expect(result.isAccepted).toBe(false);
      expect(result.previouslyUsedAt).toBe('2026-11-11T12:30:00Z');
    });

    it('maps a ticket belonging to another event to WRONG_EVENT', () => {
      const wrongEventDto: CheckInApiResponseDto = {
        ...validTicketDto,
        data: {
          ...validTicketDto.data!,
          event: {
            id: 999,
            title: 'Other Concert',
            start_date: '2026-11-11T10:00:00Z',
            end_date: '2026-11-12T04:00:00Z',
          },
        },
      };

      const result = mapCheckInResponseToResult({
        responseDto: wrongEventDto,
        requestedEventId: baseEventId,
        fallbackReference: 'BV-2026-0001',
        source: 'QR_SCAN',
        idempotencyKey,
      });

      expect(result.status).toBe('WRONG_EVENT');
      expect(result.isAccepted).toBe(false);
    });

    it('maps cancelled and expired tickets accurately', () => {
      const cancelledDto: CheckInApiResponseDto = {
        ...validTicketDto,
        data: {
          ...validTicketDto.data!,
          status: 'cancelled',
        },
      };

      const cancelledResult = mapCheckInResponseToResult({
        responseDto: cancelledDto,
        requestedEventId: baseEventId,
        fallbackReference: 'BV-2026-0001',
        source: 'MANUAL_CODE',
        idempotencyKey,
      });
      expect(cancelledResult.status).toBe('CANCELLED_REFUNDED');
      expect(cancelledResult.isAccepted).toBe(false);

      const expiredDto: CheckInApiResponseDto = {
        ...validTicketDto,
        data: {
          ...validTicketDto.data!,
          status: 'expired',
        },
      };

      const expiredResult = mapCheckInResponseToResult({
        responseDto: expiredDto,
        requestedEventId: baseEventId,
        fallbackReference: 'BV-2026-0001',
        source: 'MANUAL_CODE',
        idempotencyKey,
      });
      expect(expiredResult.status).toBe('EXPIRED');
      expect(expiredResult.isAccepted).toBe(false);
    });
  });

  describe('mapCheckInErrorToResult — Network & Server Error Safety', () => {
    it('never marks an offline or network timeout error as ACCEPTED and enables retry', () => {
      const offlineResult = mapCheckInErrorToResult({
        error: new Error('Network Error'),
        requestedEventId: baseEventId,
        fallbackReference: 'BV-2026-0001',
        source: 'QR_SCAN',
        idempotencyKey,
        isOffline: true,
      });

      expect(offlineResult.status).toBe('NETWORK_ERROR');
      expect(offlineResult.isAccepted).toBe(false);
      expect(offlineResult.canRetry).toBe(true);

      const timeoutResult = mapCheckInErrorToResult({
        error: { code: 'ECONNABORTED', message: 'timeout of 20000ms exceeded' },
        requestedEventId: baseEventId,
        fallbackReference: 'BV-2026-0001',
        source: 'QR_SCAN',
        idempotencyKey,
        isOffline: false,
      });

      expect(timeoutResult.status).toBe('NETWORK_ERROR');
      expect(timeoutResult.isAccepted).toBe(false);
      expect(timeoutResult.canRetry).toBe(true);
    });

    it('maps 400/409 backend field errors (e.g. already used, invalid ticket) to specific outcomes', () => {
      const alreadyUsedError = {
        response: {
          status: 400,
          data: {
            message: 'Validation failed',
            errors: {
              ticket_number: [{ message: 'Ticket has already been used for entry' }],
            },
          },
        },
      };

      const res = mapCheckInErrorToResult({
        error: alreadyUsedError,
        requestedEventId: baseEventId,
        fallbackReference: 'BV-2026-0001',
        source: 'MANUAL_CODE',
        idempotencyKey,
      });

      expect(res.status).toBe('ALREADY_USED');
      expect(res.isAccepted).toBe(false);
    });
  });
});

