import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  BvEvent,
  VerificationHistoryItem,
  VerificationResult,
} from '@/domain/models';
import { AuditHistoryStorage } from '@/storage/secureStorage';

interface EventVerificationContextValue {
  eventsCache: Record<number, BvEvent>;
  cacheEvents: (events: BvEvent[]) => void;
  getEventById: (eventId: number) => BvEvent | undefined;
  lastVerificationResult: VerificationResult | null;
  lastRawPayload: {
    rawInput: string;
    eventId: number;
    eventTitle: string;
    eventLocation: string;
    source: 'QR_SCAN' | 'MANUAL_CODE';
    idempotencyKey?: string;
  } | null;
  setVerificationSession: (
    result: VerificationResult,
    rawPayload: {
      rawInput: string;
      eventId: number;
      eventTitle: string;
      eventLocation: string;
      source: 'QR_SCAN' | 'MANUAL_CODE';
      idempotencyKey?: string;
    }
  ) => void;
  clearVerificationResult: () => void;
  history: VerificationHistoryItem[];
  recordHistoryItem: (item: VerificationHistoryItem) => Promise<void>;
  refreshHistory: () => Promise<void>;
}

const EventVerificationContext = createContext<
  EventVerificationContextValue | undefined
>(undefined);

export function EventVerificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [eventsCache, setEventsCache] = useState<Record<number, BvEvent>>({});
  const [lastVerificationResult, setLastVerificationResult] =
    useState<VerificationResult | null>(null);
  const [lastRawPayload, setLastRawPayload] = useState<{
    rawInput: string;
    eventId: number;
    eventTitle: string;
    eventLocation: string;
    source: 'QR_SCAN' | 'MANUAL_CODE';
    idempotencyKey?: string;
  } | null>(null);
  const [history, setHistory] = useState<VerificationHistoryItem[]>([]);

  const refreshHistory = useCallback(async () => {
    const items = await AuditHistoryStorage.getAllHistory();
    setHistory(items);
  }, []);

  useEffect(() => {
    refreshHistory();
  }, [refreshHistory]);

  const cacheEvents = useCallback((events: BvEvent[]) => {
    setEventsCache((prev) => {
      const next = { ...prev };
      for (const ev of events) {
        next[Number(ev.id)] = ev;
      }
      return next;
    });
  }, []);

  const getEventById = useCallback(
    (eventId: number) => eventsCache[Number(eventId)],
    [eventsCache]
  );

  const setVerificationSession = useCallback(
    (
      result: VerificationResult,
      rawPayload: {
        rawInput: string;
        eventId: number;
        eventTitle: string;
        eventLocation: string;
        source: 'QR_SCAN' | 'MANUAL_CODE';
        idempotencyKey?: string;
      }
    ) => {
      setLastVerificationResult(result);
      setLastRawPayload(rawPayload);

      // If accepted, increment local session check-in counter for immediate UI feedback on Event Details
      if (result.isAccepted) {
        setEventsCache((prev) => {
          const current = prev[Number(result.eventId)];
          if (!current) return prev;
          return {
            ...prev,
            [Number(result.eventId)]: {
              ...current,
              checked_in_count: (current.checked_in_count || 0) + 1,
            },
          };
        });
      }
    },
    []
  );

  const clearVerificationResult = useCallback(() => {
    setLastVerificationResult(null);
  }, []);

  const recordHistoryItem = useCallback(
    async (item: VerificationHistoryItem) => {
      await AuditHistoryStorage.appendHistoryItem(item);
      setHistory((prev) =>
        [item, ...prev.filter((x) => x.id !== item.id)].slice(0, 100)
      );
    },
    []
  );

  return (
    <EventVerificationContext.Provider
      value={{
        eventsCache,
        cacheEvents,
        getEventById,
        lastVerificationResult,
        lastRawPayload,
        setVerificationSession,
        clearVerificationResult,
        history,
        recordHistoryItem,
        refreshHistory,
      }}
    >
      {children}
    </EventVerificationContext.Provider>
  );
}

export function useEventVerification(): EventVerificationContextValue {
  const ctx = useContext(EventVerificationContext);
  if (!ctx) {
    throw new Error(
      'useEventVerification must be used within an EventVerificationProvider'
    );
  }
  return ctx;
}

