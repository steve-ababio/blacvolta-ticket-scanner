import { useCallback, useRef, useState } from 'react';
import { VerificationResult, VerificationSource } from '@/domain/models';
import {
  buildCheckInPayload,
  maskTicketReference,
} from '@/domain/verificationMapper';
import {
  generateIdempotencyKey,
  TicketVerificationService,
} from '@/services/verificationService';
import { useAuth } from '@/context/AuthContext';
import { useEventVerification } from '@/context/EventVerificationContext';
import { useNetworkStatus } from './useNetworkStatus';
import { useGateFeedback } from './useGateFeedback';

export interface ExecuteVerificationParams {
  rawInput: string;
  source: VerificationSource;
  eventId: number;
  eventTitle: string;
  eventLocation?: string;
  existingIdempotencyKey?: string;
}

export function useTicketVerification() {
  const [isVerifying, setIsVerifying] = useState(false);
  const inFlightRef = useRef(false);

  const { user } = useAuth();
  const { setVerificationSession, recordHistoryItem } = useEventVerification();
  const { isOffline } = useNetworkStatus();
  const {
    triggerAcceptedFeedback,
    triggerRejectedFeedback,
    triggerWarningFeedback,
  } = useGateFeedback();

  const verifyTicket = useCallback(
    async (
      params: ExecuteVerificationParams
    ): Promise<VerificationResult | null> => {
      // Prevent duplicate concurrent submissions from the same device
      if (inFlightRef.current) {
        return null;
      }

      const {
        rawInput,
        source,
        eventId,
        eventTitle,
        eventLocation = 'Main Entrance',
        existingIdempotencyKey,
      } = params;

      const built = buildCheckInPayload({
        rawInput,
        source,
        eventId,
        checkInLocation: eventLocation,
      });

      if ('error' in built) {
        const formatErrorResult: VerificationResult = {
          status: 'INVALID',
          isAccepted: false,
          title: 'Unrecognised Ticket Format',
          message: built.error,
          eventId,
          eventTitle,
          ticketReference: rawInput.trim().slice(0, 24) || 'N/A',
          maskedTicketReference: maskTicketReference(rawInput),
          verifiedAt: new Date().toISOString(),
          source,
          idempotencyKey: `local-invalid-${Date.now()}`,
          canRetry: false,
        };
        await triggerRejectedFeedback();
        setVerificationSession(formatErrorResult, {
          rawInput,
          eventId,
          eventTitle,
          eventLocation,
          source,
        });
        return formatErrorResult;
      }

      inFlightRef.current = true;
      setIsVerifying(true);

      const idempotencyKey =
        existingIdempotencyKey ||
        generateIdempotencyKey(eventId, built.displayReference);

      try {
        const result = await TicketVerificationService.verifyAndRedeemTicket({
          payload: built.payload,
          displayReference: built.displayReference,
          source,
          idempotencyKey,
          isOffline,
        });

        const enrichedResult: VerificationResult = {
          ...result,
          eventTitle: result.eventTitle || eventTitle,
        };

        if (enrichedResult.isAccepted) {
          await triggerAcceptedFeedback();
        } else if (
          enrichedResult.status === 'ALREADY_USED' ||
          enrichedResult.status === 'NETWORK_ERROR' ||
          enrichedResult.status === 'EVENT_NOT_ACTIVE'
        ) {
          await triggerWarningFeedback();
        } else {
          await triggerRejectedFeedback();
        }

        setVerificationSession(enrichedResult, {
          rawInput,
          eventId,
          eventTitle,
          eventLocation,
          source,
          idempotencyKey,
        });

        // Record audit entry (only for definitive server outcomes, or clearly marked network errors)
        await recordHistoryItem({
          id: `${idempotencyKey}-${Date.now()}`,
          eventId,
          eventTitle: enrichedResult.eventTitle || eventTitle,
          maskedTicketReference: enrichedResult.maskedTicketReference,
          ticketTierName: enrichedResult.ticketTierName,
          status: enrichedResult.status,
          title: enrichedResult.title,
          message: enrichedResult.message,
          source,
          verifiedAt: enrichedResult.verifiedAt,
          staffName: user?.firstName || 'Gate Staff',
          location: eventLocation,
        });

        return enrichedResult;
      } finally {
        inFlightRef.current = false;
        setIsVerifying(false);
      }
    },
    [
      isOffline,
      recordHistoryItem,
      setVerificationSession,
      triggerAcceptedFeedback,
      triggerRejectedFeedback,
      triggerWarningFeedback,
      user?.firstName,
    ]
  );

  return {
    isVerifying,
    verifyTicket,
  };
}

