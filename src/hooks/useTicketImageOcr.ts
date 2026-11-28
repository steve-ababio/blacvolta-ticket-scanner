import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import type { RecognitionResult } from 'expo-mlkit-ocr';

/** Ticket ID pattern: TKT or #TKT followed by alphanumeric/hyphen chars */
const TKT_PATTERN = /(?:#|\b)TKT[A-Z0-9\-]+/gi;

export type OcrTicketResult =
  | {
      ok: true;
      /** Raw extracted ticket text, e.g. "#TKT-ABC123" or "TKT-ABC123" */
      ticketText: string;
      /** All text detected in the image */
      fullText: string;
    }
  | {
      ok: false;
      error: string;
    };

export function useTicketImageOcr() {
  const [isScanning, setIsScanning] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);

  /**
   * Runs ML Kit / Apple Vision OCR on the image at `uri`,
   * extracts the first `TKT...` or `#TKT...` token and returns it.
   */
  const extractTicketFromImage = useCallback(
    async (uri: string): Promise<OcrTicketResult> => {
      setIsScanning(true);
      setOcrError(null);

      try {
        // expo-mlkit-ocr is a native module; on web it isn't available
        if (Platform.OS === 'web') {
          const error = 'OCR is not supported on web. Use manual entry.';
          setOcrError(error);
          return { ok: false, error };
        }

        // Dynamic import so the app still compiles/runs even if native binary is missing
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        const MlkitOcr = require('expo-mlkit-ocr') as {
          recognizeText?: (imageUri: string) => Promise<RecognitionResult>;
          isSupported?: () => boolean;
        };

        if (typeof MlkitOcr?.recognizeText !== 'function') {
          const error = 'OCR module not available. Run a development build.';
          setOcrError(error);
          return { ok: false, error };
        }

        if (typeof MlkitOcr.isSupported === 'function' && !MlkitOcr.isSupported()) {
          const error = 'On-device OCR is not supported on this device.';
          setOcrError(error);
          return { ok: false, error };
        }

        const result = await MlkitOcr.recognizeText(uri);

        const fullText =
          result?.text ||
          (Array.isArray(result?.blocks)
            ? result.blocks.map((block) => block.text ?? '').join('\n')
            : '');

        // Find first TKT... or #TKT... match (case-insensitive)
        const matches = fullText.match(TKT_PATTERN);
        if (!matches || matches.length === 0) {
          const error =
            'No ticket ID found in image. Make sure TKT… or #TKT… is clearly visible.';
          setOcrError(error);
          return { ok: false, error };
        }

        return {
          ok: true,
          ticketText: matches[0].toUpperCase(),
          fullText,
        };
      } catch (err: unknown) {
        const error =
          err instanceof Error ? err.message : 'Unknown OCR error';
        setOcrError(error);
        return { ok: false, error };
      } finally {
        setIsScanning(false);
      }
    },
    []
  );

  return { isScanning, ocrError, extractTicketFromImage };
}
