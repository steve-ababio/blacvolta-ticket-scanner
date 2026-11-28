import { useCallback, useEffect, useRef } from 'react';
import { Platform, Vibration } from 'react-native';
import * as Haptics from 'expo-haptics';

interface PlayableAudioPlayer {
  seekTo: (seconds: number) => Promise<void>;
  play: () => void;
  pause: () => void;
  release?: () => void;
}

function getOptionalAudioModule(): {
  createAudioPlayer?: (
    source: number | string | null | { uri: string }
  ) => PlayableAudioPlayer;
} | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const modulesCore = require('expo-modules-core');
    const hasNativeAudio = modulesCore?.requireOptionalNativeModule?.('ExpoAudio');
    if (!hasNativeAudio) {
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const expoAudio = require('expo-audio');
    return expoAudio ?? null;
  } catch {
    return null;
  }
}

/**
 * Provides tactile (haptic) and audio feedback for gate scanning outcomes.
 * Gracefully degrades on development builds, emulators, or devices where `ExpoAudio`
 * or `ExpoHaptics` native modules are not compiled into the binary.
 */
export function useGateFeedback() {
  const successPlayerRef = useRef<PlayableAudioPlayer | null>(null);
  const failurePlayerRef = useRef<PlayableAudioPlayer | null>(null);

  useEffect(() => {
    let mounted = true;

    try {
      const AudioModule = getOptionalAudioModule();
      if (AudioModule?.createAudioPlayer) {
        const successPlayer = AudioModule.createAudioPlayer(
          require('../../assets/audio/success-sound.mp3')
        );
        const failurePlayer = AudioModule.createAudioPlayer(
          require('../../assets/audio/failure-sound.mp3')
        );

        if (mounted) {
          successPlayerRef.current = successPlayer;
          failurePlayerRef.current = failurePlayer;
        } else {
          successPlayer?.release?.();
          failurePlayer?.release?.();
        }
      }
    } catch {
      // Audio asset loading is non-critical
    }

    return () => {
      mounted = false;
      try {
        successPlayerRef.current?.release?.();
      } catch {}
      try {
        failurePlayerRef.current?.release?.();
      } catch {}
    };
  }, []);

  const playSound = useCallback(async (player: PlayableAudioPlayer | null) => {
    if (!player) return;
    try {
      await player.seekTo(0);
      player.play();
    } catch {
      try {
        player.play();
      } catch {}
    }
  }, []);

  const triggerAcceptedFeedback = useCallback(async () => {
    if (Platform.OS !== 'web') {
      try {
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success
        );
      } catch {
        Vibration.vibrate(40);
      }
    }
    await playSound(successPlayerRef.current);
  }, [playSound]);

  const triggerRejectedFeedback = useCallback(async () => {
    if (Platform.OS !== 'web') {
      try {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } catch {
        Vibration.vibrate([0, 70, 50, 70]);
      }
    }
    await playSound(failurePlayerRef.current);
  }, [playSound]);

  const triggerWarningFeedback = useCallback(async () => {
    if (Platform.OS !== 'web') {
      try {
        await Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Warning
        );
      } catch {
        Vibration.vibrate(60);
      }
    }
    await playSound(failurePlayerRef.current);
  }, [playSound]);

  return {
    triggerAcceptedFeedback,
    triggerRejectedFeedback,
    triggerWarningFeedback,
  };
}
