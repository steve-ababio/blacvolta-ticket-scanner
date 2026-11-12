import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { AmbientScreenBackground } from '@/components/AmbientScreenBackground';
import { FONTS } from '@/theme/typography';

const BOOT_STEPS = [
  'Calibrating telephoto QR optics…',
  'Verifying encrypted gate credentials…',
  'Synchronizing live event ledger…',
];

/**
 * Required Screen 1: Splash / Session Check
 * Warm atmospheric frosted-glass Bento splash with multi-stage choreographed animations:
 * - Ambient floating light orbs
 * - Expanding concentric sonar pulse rings
 * - Dynamic QR corner brackets locking onto the frosted logo squircle
 * - Vertical laser scan line sweeping over the brand mark
 * - Staggered spring entrance for editorial Poppins typography & Bento status cards
 * - Smooth animated progress bar & cinematic exit transition
 */
export default function SplashSessionCheckScreen() {
  const { isAuthenticated, isRestoring } = useAuth();
  const router = useRouter();
  const [stepIndex, setStepIndex] = useState(0);
  const [minSplashComplete, setMinSplashComplete] = useState(false);

  // Master entrance & exit values
  const screenOpacity = useRef(new Animated.Value(1)).current;
  const screenScale = useRef(new Animated.Value(1)).current;

  // Top capsule badge
  const topPillOpacity = useRef(new Animated.Value(0)).current;
  const topPillTranslateY = useRef(new Animated.Value(-22)).current;
  const liveDotScale = useRef(new Animated.Value(1)).current;

  // Centerpiece Logo Squircle + QR Brackets
  const logoScale = useRef(new Animated.Value(0.65)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const bracketSpread = useRef(new Animated.Value(22)).current;
  const bracketOpacity = useRef(new Animated.Value(0)).current;

  // Laser scan line inside the logo squircle
  const scanLineY = useRef(new Animated.Value(-52)).current;

  // Concentric pulse rings
  const ring1Scale = useRef(new Animated.Value(0.85)).current;
  const ring1Opacity = useRef(new Animated.Value(0.55)).current;
  const ring2Scale = useRef(new Animated.Value(0.85)).current;
  const ring2Opacity = useRef(new Animated.Value(0.4)).current;

  // Ambient drifting background orbs
  const orbFloat = useRef(new Animated.Value(0)).current;

  // Editorial Title & Subtitle staggered reveal
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(24)).current;
  const subtitleOpacity = useRef(new Animated.Value(0)).current;
  const subtitleTranslateY = useRef(new Animated.Value(18)).current;

  // Bento feature squircles + Bottom status dock
  const bentoLeftOpacity = useRef(new Animated.Value(0)).current;
  const bentoLeftTranslateY = useRef(new Animated.Value(28)).current;
  const bentoRightOpacity = useRef(new Animated.Value(0)).current;
  const bentoRightTranslateY = useRef(new Animated.Value(28)).current;
  const dockOpacity = useRef(new Animated.Value(0)).current;
  const dockTranslateY = useRef(new Animated.Value(32)).current;

  // Progress bar width interpolation (0 -> 1)
  const progressValue = useRef(new Animated.Value(0.06)).current;

  useEffect(() => {
    // Cycle boot status messages
    const stepTimer1 = setTimeout(() => setStepIndex(1), 700);
    const stepTimer2 = setTimeout(() => setStepIndex(2), 1450);

    // 1. Staggered choreographed entrance
    Animated.sequence([
      Animated.parallel([
        Animated.timing(topPillOpacity, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(topPillTranslateY, {
          toValue: 0,
          damping: 14,
          stiffness: 120,
          useNativeDriver: true,
        }),
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 550,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          damping: 12,
          stiffness: 110,
          useNativeDriver: true,
        }),
      ]),
      // Lock QR corner brackets inward onto the logo squircle
      Animated.parallel([
        Animated.timing(bracketOpacity, {
          toValue: 1,
          duration: 320,
          useNativeDriver: true,
        }),
        Animated.spring(bracketSpread, {
          toValue: 0,
          damping: 13,
          stiffness: 140,
          useNativeDriver: true,
        }),
        Animated.timing(titleOpacity, {
          toValue: 1,
          duration: 480,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(titleTranslateY, {
          toValue: 0,
          damping: 15,
          stiffness: 120,
          useNativeDriver: true,
        }),
      ]),
      // Reveal subtitle, Bento squircles, and bottom progress dock
      Animated.stagger(110, [
        Animated.parallel([
          Animated.timing(subtitleOpacity, {
            toValue: 1,
            duration: 420,
            useNativeDriver: true,
          }),
          Animated.spring(subtitleTranslateY, {
            toValue: 0,
            damping: 15,
            stiffness: 125,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(bentoLeftOpacity, {
            toValue: 1,
            duration: 420,
            useNativeDriver: true,
          }),
          Animated.spring(bentoLeftTranslateY, {
            toValue: 0,
            damping: 14,
            stiffness: 120,
            useNativeDriver: true,
          }),
          Animated.timing(bentoRightOpacity, {
            toValue: 1,
            duration: 420,
            useNativeDriver: true,
          }),
          Animated.spring(bentoRightTranslateY, {
            toValue: 0,
            damping: 14,
            stiffness: 120,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(dockOpacity, {
            toValue: 1,
            duration: 450,
            useNativeDriver: true,
          }),
          Animated.spring(dockTranslateY, {
            toValue: 0,
            damping: 15,
            stiffness: 120,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();

    // 2. Smooth progress bar fill across the boot sequence
    Animated.timing(progressValue, {
      toValue: 1,
      duration: 2050,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    }).start();

    // 3. Continuous vertical laser scan line inside the logo squircle
    const scanLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineY, {
          toValue: 52,
          duration: 1250,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scanLineY, {
          toValue: -52,
          duration: 1250,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    scanLoop.start();

    // 4. Concentric sonar pulse rings expanding outward
    const pulseRing1 = Animated.loop(
      Animated.parallel([
        Animated.timing(ring1Scale, {
          toValue: 1.65,
          duration: 2200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(ring1Opacity, {
          toValue: 0,
          duration: 2200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ])
    );

    const pulseRing2 = Animated.loop(
      Animated.sequence([
        Animated.delay(750),
        Animated.parallel([
          Animated.timing(ring2Scale, {
            toValue: 1.9,
            duration: 2200,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ring2Opacity, {
            toValue: 0,
            duration: 2200,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    pulseRing1.start();
    pulseRing2.start();

    // 5. Ambient floating aura orbs & live dot pulse
    const orbLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(orbFloat, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(orbFloat, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    orbLoop.start();

    const dotLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(liveDotScale, {
          toValue: 1.35,
          duration: 650,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(liveDotScale, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    dotLoop.start();

    // Allow the choreographed splash sequence to finish before transitioning
    const minSplashTimer = setTimeout(() => {
      setMinSplashComplete(true);
    }, 2200);

    return () => {
      clearTimeout(stepTimer1);
      clearTimeout(stepTimer2);
      clearTimeout(minSplashTimer);
      scanLoop.stop();
      pulseRing1.stop();
      pulseRing2.stop();
      orbLoop.stop();
      dotLoop.stop();
    };
  }, [
    bentoLeftOpacity,
    bentoLeftTranslateY,
    bentoRightOpacity,
    bentoRightTranslateY,
    bracketOpacity,
    bracketSpread,
    dockOpacity,
    dockTranslateY,
    liveDotScale,
    logoOpacity,
    logoScale,
    orbFloat,
    progressValue,
    ring1Opacity,
    ring1Scale,
    ring2Opacity,
    ring2Scale,
    scanLineY,
    subtitleOpacity,
    subtitleTranslateY,
    titleOpacity,
    titleTranslateY,
    topPillOpacity,
    topPillTranslateY,
  ]);

  // Execute cinematic exit transition once both session check & splash choreography complete
  useEffect(() => {
    if (isRestoring || !minSplashComplete) return;

    Animated.parallel([
      Animated.timing(screenOpacity, {
        toValue: 0,
        duration: 340,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(screenScale, {
        toValue: 1.06,
        duration: 340,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (isAuthenticated) {
        router.replace('/(app)/events');
      } else {
        router.replace('/login');
      }
    });
  }, [isAuthenticated, isRestoring, minSplashComplete, router, screenOpacity, screenScale]);

  const orbTranslateY = orbFloat.interpolate({
    inputRange: [0, 1],
    outputRange: [-14, 14],
  });

  const negBracketSpread = Animated.multiply(bracketSpread, -1);

  const progressWidth = progressValue.interpolate({
    inputRange: [0, 1],
    outputRange: ['8%', '100%'],
  });

  return (
    <AmbientScreenBackground>
      <Animated.View
        style={[
          styles.container,
          {
            opacity: screenOpacity,
            transform: [{ scale: screenScale }],
          },
        ]}
        accessible
        accessibilityRole="progressbar"
      >
        {/* Ambient drifting warm sunlit aura orbs */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ambientOrbTop,
            { transform: [{ translateY: orbTranslateY }] },
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ambientOrbBottom,
            {
              transform: [
                { translateY: Animated.multiply(orbTranslateY, -1) },
              ],
            },
          ]}
        />

        {/* Top Frosted Status Pill */}
        <Animated.View
          style={[
            styles.topCapsule,
            {
              opacity: topPillOpacity,
              transform: [{ translateY: topPillTranslateY }],
            },
          ]}
        >
          <Animated.View
            style={[
              styles.liveDot,
              { transform: [{ scale: liveDotScale }] },
            ]}
          />
          <Text style={styles.topCapsuleText}>BLACVOLTA GATE OS</Text>
        </Animated.View>

        {/* Centerpiece: Concentric Pulse Rings + QR Scanner Brackets + Frosted Squircle Logo */}
        <View style={styles.heroCenterWrapper}>
          {/* Expanding Sonar Ring 1 */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pulseRing,
              {
                opacity: ring1Opacity,
                transform: [{ scale: ring1Scale }],
              },
            ]}
          />
          {/* Expanding Sonar Ring 2 */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pulseRing,
              {
                opacity: ring2Opacity,
                transform: [{ scale: ring2Scale }],
              },
            ]}
          />

          {/* Dynamic QR Viewfinder Corner Brackets */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.cornerBracket,
              styles.cornerTL,
              {
                opacity: bracketOpacity,
                transform: [
                  { translateX: negBracketSpread },
                  { translateY: negBracketSpread },
                ],
              },
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.cornerBracket,
              styles.cornerTR,
              {
                opacity: bracketOpacity,
                transform: [
                  { translateX: bracketSpread },
                  { translateY: negBracketSpread },
                ],
              },
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.cornerBracket,
              styles.cornerBL,
              {
                opacity: bracketOpacity,
                transform: [
                  { translateX: negBracketSpread },
                  { translateY: bracketSpread },
                ],
              },
            ]}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.cornerBracket,
              styles.cornerBR,
              {
                opacity: bracketOpacity,
                transform: [
                  { translateX: bracketSpread },
                  { translateY: bracketSpread },
                ],
              },
            ]}
          />

          {/* Warm Frosted Glass Logo Squircle */}
          <Animated.View
            style={[
              styles.logoSquircle,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <Image
              source={require('../assets/images/logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />

            {/* Animated Laser Scan Sweep Line */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.laserLineWrapper,
                { transform: [{ translateY: scanLineY }] },
              ]}
            >
              <View style={styles.laserGlow} />
              <View style={styles.laserCore} />
            </Animated.View>
          </Animated.View>
        </View>

        {/* Editorial Brand Typography */}
        <Animated.View
          style={{
            opacity: titleOpacity,
            transform: [{ translateY: titleTranslateY }],
            alignItems: 'center',
          }}
        >
          <Text style={styles.brandTitle}>BlacVolta</Text>
        </Animated.View>

        <Animated.View
          style={{
            opacity: subtitleOpacity,
            transform: [{ translateY: subtitleTranslateY }],
            alignItems: 'center',
          }}
        >
          <Text style={styles.brandSubtitle}>
            Ticket Merchant & Gate Check-In
          </Text>
        </Animated.View>

        {/* 2-Column Warm Frosted Bento Feature Pills */}
        <View style={styles.bentoRow}>
          <Animated.View
            style={[
              styles.bentoCard,
              styles.bentoCardWarm,
              {
                opacity: bentoLeftOpacity,
                transform: [{ translateY: bentoLeftTranslateY }],
              },
            ]}
          >
            <View style={styles.bentoIconCircle}>
              <Ionicons name="scan-outline" size={18} color="#FFFFFF" />
            </View>
            <Text style={styles.bentoLabel}>OPTICS</Text>
            <Text style={styles.bentoValue}>2x / 3x Tele</Text>
          </Animated.View>

          <Animated.View
            style={[
              styles.bentoCard,
              styles.bentoCardDark,
              {
                opacity: bentoRightOpacity,
                transform: [{ translateY: bentoRightTranslateY }],
              },
            ]}
          >
            <View style={styles.bentoIconCircle}>
              <Ionicons
                name="shield-checkmark-outline"
                size={18}
                color="#FFFFFF"
              />
            </View>
            <Text style={styles.bentoLabel}>SECURITY</Text>
            <Text style={styles.bentoValue}>Atomic Gate</Text>
          </Animated.View>
        </View>

        {/* Bottom Floating Frosted Progress Dock */}
        <Animated.View
          style={[
            styles.bottomDock,
            {
              opacity: dockOpacity,
              transform: [{ translateY: dockTranslateY }],
            },
          ]}
        >
          <View style={styles.dockHeaderRow}>
            <Text style={styles.loadingText}>{BOOT_STEPS[stepIndex]}</Text>
            <Ionicons
              name="sparkles-outline"
              size={15}
              color="rgba(255, 255, 255, 0.85)"
            />
          </View>
          <View style={styles.progressTrack}>
            <Animated.View
              style={[styles.progressFill, { width: progressWidth }]}
            />
          </View>
        </Animated.View>
      </Animated.View>
    </AmbientScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 36,
  },
  ambientOrbTop: {
    position: 'absolute',
    top: '12%',
    right: -40,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(242, 223, 206, 0.18)',
  },
  ambientOrbBottom: {
    position: 'absolute',
    bottom: '16%',
    left: -50,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(196, 166, 138, 0.16)',
  },
  topCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(186, 158, 134, 0.34)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    marginBottom: 42,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FFFFFF',
  },
  topCapsuleText: {
    fontFamily: FONTS.medium,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.92)',
    letterSpacing: 1.6,
  },
  heroCenterWrapper: {
    width: 148,
    height: 148,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  pulseRing: {
    position: 'absolute',
    width: 124,
    height: 124,
    borderRadius: 42,
    backgroundColor: 'rgba(242, 223, 206, 0.18)',
  },
  logoSquircle: {
    width: 118,
    height: 118,
    borderRadius: 38,
    backgroundColor: 'rgba(208, 180, 154, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  logo: {
    width: 68,
    height: 68,
  },
  laserLineWrapper: {
    position: 'absolute',
    left: 10,
    right: 10,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  laserGlow: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  laserCore: {
    width: '100%',
    height: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
  },
  cornerBracket: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderColor: 'rgba(255, 255, 255, 0.88)',
  },
  cornerTL: {
    top: 4,
    left: 4,
    borderTopWidth: 2.5,
    borderLeftWidth: 2.5,
    borderTopLeftRadius: 14,
  },
  cornerTR: {
    top: 4,
    right: 4,
    borderTopWidth: 2.5,
    borderRightWidth: 2.5,
    borderTopRightRadius: 14,
  },
  cornerBL: {
    bottom: 4,
    left: 4,
    borderBottomWidth: 2.5,
    borderLeftWidth: 2.5,
    borderBottomLeftRadius: 14,
  },
  cornerBR: {
    bottom: 4,
    right: 4,
    borderBottomWidth: 2.5,
    borderRightWidth: 2.5,
    borderBottomRightRadius: 14,
  },
  brandTitle: {
    fontFamily: FONTS.light,
    fontSize: 44,
    color: '#FFFFFF',
    letterSpacing: -0.8,
  },
  brandSubtitle: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.82)',
    marginTop: 4,
    letterSpacing: 0.2,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 34,
    width: '100%',
    maxWidth: 330,
  },
  bentoCard: {
    flex: 1,
    borderRadius: 28,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  bentoCardWarm: {
    backgroundColor: 'rgba(196, 166, 138, 0.34)',
  },
  bentoCardDark: {
    backgroundColor: 'rgba(56, 40, 28, 0.44)',
  },
  bentoIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  bentoLabel: {
    fontFamily: FONTS.medium,
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.72)',
    letterSpacing: 1.2,
  },
  bentoValue: {
    fontFamily: FONTS.medium,
    fontSize: 15,
    color: '#FFFFFF',
    marginTop: 2,
  },
  bottomDock: {
    width: '100%',
    maxWidth: 330,
    marginTop: 20,
    borderRadius: 28,
    backgroundColor: 'rgba(32, 22, 15, 0.52)',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  dockHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  loadingText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.88)',
  },
  progressTrack: {
    width: '100%',
    height: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
});
