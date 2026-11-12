import { useCallback, useEffect, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import { Platform } from 'react-native';

/**
 * Provides tactile (haptic) and audio feedback for gate scanning outcomes.
 * Gracefully degrades on platforms or devices where audio/haptics are unavailable.
 */
export function useGateFeedback() {
  const successSoundRef = useRef<Audio.Sound | null>(null);
  const failureSoundRef = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    let mounted = true;

    async function loadSounds() {
      try {
        const [{ sound: successSound }, { sound: failureSound }] =
          await Promise.all([
            Audio.Sound.createAsync(
              require('../../assets/audio/success-sound.mp3'),
              { shouldPlay: false }
            ),
            Audio.Sound.createAsync(
              require('../../assets/audio/failure-sound.mp3'),
              { shouldPlay: false }
            ),
          ]);
        if (mounted) {
          successSoundRef.current = successSound;
          failureSoundRef.current = failureSound;
        } else {
          await successSound.unloadAsync();
          await failureSound.unloadAsync();
        }
      } catch {
        // Audio asset loading is non-critical
      }
    }

    loadSounds();

    return () => {
      mounted = false;
      successSoundRef.current?.unloadAsync().catch(() => {});
      failureSoundRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  const triggerAcceptedFeedback = useCallback(async () => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => {}
      );
    }
    try {
      await successSoundRef.current?.replayAsync();
    } catch {
      // Ignore playback error
    }
  }, []);

  const triggerRejectedFeedback = useCallback(async () => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
        () => {}
      );
    }
    try {
      await failureSoundRef.current?.replayAsync();
    } catch {
      // Ignore playback error
    }
  }, []);

  const triggerWarningFeedback = useCallback(async () => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {}
      );
    }
    try {
      await failureSoundRef.current?.replayAsync();
    } catch {
      // Ignore playback error
    }
  }, []);

  return {
    triggerAcceptedFeedback,
    triggerRejectedFeedback,
    triggerWarningFeedback,
  };
}

