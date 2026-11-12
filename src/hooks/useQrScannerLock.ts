import { useCallback, useRef } from 'react';

export interface QrScannerLockOptions {
  cooldownMs?: number;
}

/**
 * Prevents duplicate camera callbacks while a verification request is in-flight
 * or when the camera repeatedly decodes the same QR frame within the cooldown window.
 *
 * Requirement 5 (Duplicate and concurrent scans):
 * "Debounce repeated camera reads of the same QR payload while the first verification is pending."
 */
export function useQrScannerLock(options?: QrScannerLockOptions) {
  const { cooldownMs = 2200 } = options || {};
  const isLockedRef = useRef(false);
  const lastValueRef = useRef<string | null>(null);
  const lastTimeRef = useRef<number>(0);

  const acquireLock = useCallback(
    (rawPayload: string): boolean => {
      const trimmed = (rawPayload || '').trim();
      if (!trimmed) return false;

      if (isLockedRef.current) {
        return false;
      }

      const now = Date.now();
      if (
        lastValueRef.current === trimmed &&
        now - lastTimeRef.current < cooldownMs
      ) {
        return false;
      }

      isLockedRef.current = true;
      lastValueRef.current = trimmed;
      lastTimeRef.current = now;
      return true;
    },
    [cooldownMs]
  );

  const releaseLock = useCallback((clearLastValue = false) => {
    isLockedRef.current = false;
    if (clearLastValue) {
      lastValueRef.current = null;
      lastTimeRef.current = 0;
    }
  }, []);

  return {
    acquireLock,
    releaseLock,
    isLocked: () => isLockedRef.current,
  };
}

