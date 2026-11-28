import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { FONTS } from '@/theme/typography';

interface EventsLoadingIndicatorProps {
  compact?: boolean;
}

interface WaveBarConfig {
  /** Sequence of target scaleY values (0..1) to mimic organic Spotify equalizer motion */
  keyframes: [number, number, number, number];
  /** Duration per leg in ms (varied per bar so bars never lock in phase) */
  durations: [number, number, number, number];
  /** Initial scaleY value */
  initialScale: number;
}

const WAVE_BARS: WaveBarConfig[] = [
  {
    initialScale: 0.25,
    keyframes: [0.85, 0.3, 1.0, 0.25],
    durations: [260, 210, 280, 230],
  },
  {
    initialScale: 0.65,
    keyframes: [0.22, 0.95, 0.4, 0.65],
    durations: [220, 270, 200, 250],
  },
  {
    initialScale: 0.9,
    keyframes: [0.35, 1.0, 0.25, 0.9],
    durations: [240, 190, 260, 210],
  },
  {
    initialScale: 0.4,
    keyframes: [0.95, 0.28, 0.78, 0.4],
    durations: [200, 250, 220, 270],
  },
  {
    initialScale: 0.55,
    keyframes: [0.25, 0.88, 0.35, 0.55],
    durations: [270, 220, 240, 195],
  },
];

export const EventsLoadingIndicator: React.FC<EventsLoadingIndicatorProps> = ({
  compact = false,
}) => {
  const barScales = useRef(
    WAVE_BARS.map((bar) => new Animated.Value(bar.initialScale))
  ).current;

  useEffect(() => {
    const loops = WAVE_BARS.map((bar, index) => {
      const animValue = barScales[index];
      return Animated.loop(
        Animated.sequence(
          bar.keyframes.map((toValue, stepIdx) =>
            Animated.timing(animValue, {
              toValue,
              duration: bar.durations[stepIdx],
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            })
          )
        )
      );
    });

    loops.forEach((loop) => loop.start());

    return () => {
      loops.forEach((loop) => loop.stop());
    };
  }, [barScales]);

  const maxBarHeight = compact ? 18 : 34;
  const barWidth = compact ? 3.5 : 4;
  const barGap = compact ? 4 : 6;

  return (
    <View
      style={compact ? styles.compactContainer : styles.container}
      accessibilityRole="progressbar"
      accessibilityLabel="loading events"
    >
      <View
        style={[
          styles.waveRow,
          {
            height: maxBarHeight,
            gap: barGap,
          },
        ]}
      >
        {barScales.map((scaleY, index) => (
          <Animated.View
            key={index}
            style={[
              styles.waveBar,
              {
                width: barWidth,
                height: maxBarHeight,
                borderRadius: barWidth / 2,
                transform: [{ scaleY }],
              },
            ]}
          />
        ))}
      </View>

      <Text style={compact ? styles.compactText : styles.loadingText}>
        loading events
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 14,
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waveBar: {
    backgroundColor: '#FFFFFF',
  },
  loadingText: {
    fontFamily: FONTS.regular,
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.9)',
    letterSpacing: 0.4,
  },
  compactText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.85)',
    letterSpacing: 0.3,
  },
});

