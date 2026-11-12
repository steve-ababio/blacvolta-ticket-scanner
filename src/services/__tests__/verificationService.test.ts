import { TicketVerificationService } from '../verificationService';
import { apiClient } from '../apiClient';

jest.mock('../apiClient', () => ({
  apiClient: {
    post: jest.fn(),
  },
}));

jest.mock('@/storage/secureStorage', () => ({
  CredentialStorage: {
    getOrCreateDeviceId: jest.fn().mockResolvedValue('bv-ios-test-device-01'),
  },
}));

describe('TicketVerificationService — /api/tickets/check-in Integration Contract', () => {
  const mockedPost = apiClient.post as jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('posts TicketData to /api/tickets/check-in with idempotency and device headers', async () => {
    mockedPost.mockResolvedValueOnce({
      data: {
        success: true,
        message: 'Ticket accepted',
        data: {
          id: 77,
          ticket_number: 'BV-7700',
          status: 'active',
          is_used: false,
          event: {
            id: 12,
            title: 'BlacVolta Beach Rave',
            start_date: '2026-11-11T12:00:00Z',
            end_date: '2026-11-12T02:00:00Z',
          },
        },
      },
    });

    const result = await TicketVerificationService.verifyAndRedeemTicket({
      payload: {
        qr_code_data: 'raw-qr-token-7700',
        ticket_number: 'BV-7700',
        check_in_location: 'Main Gate',
        notes: '',
        event_id: 12,
      },
      displayReference: 'BV-7700',
      source: 'QR_SCAN',
      idempotencyKey: 'idem-fixed-001',
    });

    expect(mockedPost).toHaveBeenCalledWith(
      '/api/tickets/check-in',
      {
        qr_code_data: 'raw-qr-token-7700',
        ticket_number: 'BV-7700',
        check_in_location: 'Main Gate',
        notes: '',
        event_id: 12,
      },
      {
        headers: {
          'X-Idempotency-Key': 'idem-fixed-001',
          'X-Device-Id': 'bv-ios-test-device-01',
          'X-Verification-Source': 'QR_SCAN',
        },
      }
    );

    expect(result.status).toBe('ACCEPTED');
    expect(result.isAccepted).toBe(true);
  });

  it('prevents concurrent duplicate acceptance when backend returns already_used on second scanner', async () => {
    // First scanner receives ACCEPTED
    mockedPost.mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          id: 88,
          ticket_number: 'BV-SINGLE-USE',
          status: 'active',
          is_used: false,
          event: {
            id: 12,
            title: 'BlacVolta Beach Rave',
            start_date: '2026-11-11T12:00:00Z',
            end_date: '2026-11-12T02:00:00Z',
          },
        },
      },
    });

    // Second concurrent scanner receives 409 / already used from atomic backend check-in
    mockedPost.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          success: false,
          message: 'Ticket already used',
          previously_used_at: '2026-11-11T14:10:00Z',
        },
      },
    });

    const [firstScan, secondScan] = await Promise.all([
      TicketVerificationService.verifyAndRedeemTicket({
        payload: { ticket_number: 'BV-SINGLE-USE', event_id: 12 },
        displayReference: 'BV-SINGLE-USE',
        source: 'QR_SCAN',
      }),
      TicketVerificationService.verifyAndRedeemTicket({
        payload: { ticket_number: 'BV-SINGLE-USE', event_id: 12 },
        displayReference: 'BV-SINGLE-USE',
        source: 'QR_SCAN',
      }),
    ]);

    expect(firstScan.status).toBe('ACCEPTED');
    expect(firstScan.isAccepted).toBe(true);

    expect(secondScan.status).toBe('ALREADY_USED');
    expect(secondScan.isAccepted).toBe(false);
    expect(secondScan.previouslyUsedAt).toBe('2026-11-11T14:10:00Z');
  });
});

