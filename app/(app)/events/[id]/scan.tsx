import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  AppStateStatus,
  Easing,
  Image,
  LayoutChangeEvent,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  BarcodeScanningResult,
  CameraView,
  LensInfo,
  useCameraPermissions,
} from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { evaluateEventEligibility } from '@/domain/eventEligibility';
import { useEventVerification } from '@/context/EventVerificationContext';
import { useQrScannerLock } from '@/hooks/useQrScannerLock';
import { useTicketVerification } from '@/hooks/useTicketVerification';
import { useTicketImageOcr } from '@/hooks/useTicketImageOcr';
import { AmbientScreenBackground } from '@/components/AmbientScreenBackground';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

/**
 * Required Screen 5: QR Scanner
 * Full-bleed camera viewport matching the reference scanner UI:
 * - Top floating white circular back & close buttons + centered title
 * - Large white rounded corner brackets + horizontal white scan line with translucent wash
 * - 4-tile rounded-square mode selector row (2x Tele, 3x Tele, 1x Wide, Code Entry)
 * - Bottom 3-control bar (Event/History thumbnail circle, large double-ring white scanner button, dark circular torch/mode button)
 */
export default function QrScannerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const eventId = Number(id);
  const router = useRouter();

  const { getEventById } = useEventVerification();
  const event = getEventById(eventId);

  const [permission, requestPermission] = useCameraPermissions();
  const [torchEnabled, setTorchEnabled] = useState(false);
  // Default to 'telephoto' (2x optical telephoto) for QR code gate scanning
  const [lensMode, setLensMode] = useState<'telephoto' | 'telephoto3x' | 'wide'>(
    'telephoto'
  );
  const [isScreenFocused, setIsScreenFocused] = useState(true);
  const [isAppActive, setIsAppActive] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [frameHeight, setFrameHeight] = useState(300);
  const scanLineProgress = useRef(new Animated.Value(0)).current;

  const { acquireLock, releaseLock } = useQrScannerLock({ cooldownMs: 2500 });
  const { isVerifying, verifyTicket } = useTicketVerification();
  const { isScanning: isOcrScanning, extractTicketFromImage } = useTicketImageOcr();

  /** Ref to the CameraView so we can call takePictureAsync */
  const cameraRef = useRef<CameraView>(null);

  /** Whether an OCR capture is in progress (UI feedback) */
  const [captureMode, setCaptureMode] = useState<'qr' | 'ocr'>('qr');
  const [availableLenses, setAvailableLenses] = useState<LensInfo[]>([]);

  const ultraWideLensDeviceType = React.useMemo(() => {
    const ultraWide = availableLenses.find(
      (lens) =>
        lens.deviceType === 'AVCaptureDeviceTypeBuiltInUltraWideCamera' ||
        /ultra\s*wide/i.test(lens.deviceType) ||
        /ultra\s*wide/i.test(lens.localizedName)
    );
    return (
      ultraWide?.deviceType ??
      (Platform.OS === 'ios'
        ? 'AVCaptureDeviceTypeBuiltInUltraWideCamera'
        : undefined)
    );
  }, [availableLenses]);

  useEffect(() => {
    scanLineProgress.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineProgress, {
          toValue: 1,
          duration: 2100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(scanLineProgress, {
          toValue: 0,
          duration: 2100,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [scanLineProgress]);

  const eventTitle = event?.title || `Event #${eventId}`;
  const eventLocation =
    event?.location?.name || event?.venue || 'Main Entrance';
  const coverImage = event?.featured_image_url || event?.banner_image_url;

  const eligibility = event ? evaluateEventEligibility(event) : null;

  // Release camera when screen loses focus; unlock scanner when returning to screen
  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      releaseLock(true);
      return () => {
        setIsScreenFocused(false);
        setTorchEnabled(false);
      };
    }, [releaseLock])
  );

  // Release camera when app goes to background
  useEffect(() => {
    const handleAppStateChange = (nextState: AppStateStatus) => {
      const active = nextState === 'active';
      setIsAppActive(active);
      if (!active) {
        setTorchEnabled(false);
      }
    };
    const sub = AppState.addEventListener('change', handleAppStateChange);
    return () => sub.remove();
  }, []);

  const handleBarcodeScanned = useCallback(
    async (scanResult: BarcodeScanningResult) => {
      if (isVerifying || !scanResult.data) return;
      if (eligibility && !eligibility.canScan) return;

      // Debounce repeated reads of the same QR code or concurrent frames
      if (!acquireLock(scanResult.data)) {
        return;
      }

      const result = await verifyTicket({
        rawInput: scanResult.data,
        source: 'QR_SCAN',
        eventId,
        eventTitle,
        eventLocation,
      });

      if (result) {
        router.push(`/(app)/events/${eventId}/result`);
      } else {
        releaseLock();
      }
    },
    [
      acquireLock,
      eligibility,
      eventId,
      eventLocation,
      eventTitle,
      isVerifying,
      releaseLock,
      router,
      verifyTicket,
    ]
  );

  /**
   * Capture a photo, extract the TKT... or #TKT... ticket ID via on-device OCR,
   * then run the same verifyTicket flow as a QR scan.
   */
  const handleCaptureOcr = useCallback(async () => {
    if (isVerifying || isOcrScanning) return;
    if (eligibility && !eligibility.canScan) return;

    if (!cameraRef.current) return;

    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.85,
        skipProcessing: false,
      });

      if (!photo?.uri) return;

      const ocrResult = await extractTicketFromImage(photo.uri);

      if (!ocrResult.ok) {
        Alert.alert('No Ticket ID Found', ocrResult.error, [{ text: 'OK' }]);
        return;
      }

      // Debounce the same way QR scanning does
      if (!acquireLock(ocrResult.ticketText)) return;

      const result = await verifyTicket({
        rawInput: ocrResult.ticketText,
        source: 'MANUAL_CODE', // text capture uses the same manual path
        eventId,
        eventTitle,
        eventLocation,
      });

      if (result) {
        router.push(`/(app)/events/${eventId}/result`);
      } else {
        releaseLock();
      }
    } catch {
      Alert.alert('Capture Failed', 'Could not take photo. Try again.');
    }
  }, [
    acquireLock,
    eligibility,
    eventId,
    eventLocation,
    eventTitle,
    extractTicketFromImage,
    isOcrScanning,
    isVerifying,
    releaseLock,
    router,
    verifyTicket,
  ]);

  // Guard if event is not eligible for scanning
  if (eligibility && !eligibility.canScan) {
    return (
      <AmbientScreenBackground imageUri={coverImage}>
        <SafeAreaView style={styles.safeArea}>
          <ConnectionBanner />
          <View style={styles.topHeader}>
            <Pressable
              onPress={() => router.back()}
              style={styles.whiteCircleBtn}
              accessibilityRole="button"
            >
              <Ionicons name="arrow-back" size={20} color="#140E0A" />
            </Pressable>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Ticket Scanner
            </Text>
            <Pressable
              onPress={() => router.back()}
              style={styles.whiteCircleBtn}
              accessibilityRole="button"
            >
              <Ionicons name="close" size={20} color="#140E0A" />
            </Pressable>
          </View>
          <View style={styles.permissionContainer}>
            <Ionicons
              name="lock-closed-outline"
              size={48}
              color={COLORS.warningText}
            />
            <Text style={styles.permissionTitle}>Scanning Not Active</Text>
            <Text style={styles.permissionDesc}>
              {eligibility.reason ||
                'This event is not currently accepting gate check-ins.'}
            </Text>
            <Pressable
              onPress={() => router.back()}
              style={styles.primaryBtn}
              accessibilityRole="button"
            >
              <Text style={styles.primaryBtnText}>Return to Event Details</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </AmbientScreenBackground>
    );
  }

  // Permission loading state
  if (!permission) {
    return (
      <AmbientScreenBackground imageUri={coverImage}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.permissionContainer}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.permissionDesc}>
              Checking camera permissions…
            </Text>
          </View>
        </SafeAreaView>
      </AmbientScreenBackground>
    );
  }

  // Camera permission not yet granted or denied
  if (!permission.granted) {
    return (
      <AmbientScreenBackground imageUri={coverImage}>
        <SafeAreaView style={styles.safeArea}>
          <ConnectionBanner />
          <View style={styles.topHeader}>
            <Pressable
              onPress={() => router.back()}
              style={styles.whiteCircleBtn}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={20} color="#140E0A" />
            </Pressable>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Ticket Scanner
            </Text>
            <Pressable
              onPress={() => router.back()}
              style={styles.whiteCircleBtn}
              accessibilityRole="button"
              accessibilityLabel="Close scanner"
            >
              <Ionicons name="close" size={20} color="#140E0A" />
            </Pressable>
          </View>

          <View style={styles.permissionContainer}>
            <View style={styles.iconBadge}>
              <Ionicons name="camera-outline" size={40} color="#FFFFFF" />
            </View>
            <Text style={styles.permissionTitle}>Camera Access Required</Text>
            <Text style={styles.permissionDesc}>
              BlacVolta Check-In needs camera access to scan attendee QR tickets
              at the entrance gate. If camera access is unavailable, you can
              still verify tickets by entering the ticket code manually.
            </Text>

            {permission.canAskAgain ? (
              <Pressable
                onPress={requestPermission}
                style={styles.primaryBtn}
                accessibilityRole="button"
                accessibilityLabel="Grant Camera Permission"
              >
                <Ionicons name="camera" size={20} color="#140E0A" />
                <Text style={styles.primaryBtnText}>Enable Camera Access</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => Linking.openSettings()}
                style={styles.primaryBtn}
                accessibilityRole="button"
                accessibilityLabel="Open Device Settings"
              >
                <Ionicons name="settings-outline" size={20} color="#140E0A" />
                <Text style={styles.primaryBtnText}>Open Device Settings</Text>
              </Pressable>
            )}

            <Pressable
              onPress={() =>
                router.replace(`/(app)/events/${eventId}/manual-entry`)
              }
              style={styles.secondaryBtn}
              accessibilityRole="button"
              accessibilityLabel="Verify by Manual Ticket Code"
            >
              <Ionicons name="keypad-outline" size={20} color="#FFFFFF" />
              <Text style={styles.secondaryBtnText}>
                Enter Ticket Code Manually
              </Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </AmbientScreenBackground>
    );
  }

  const shouldRenderCamera = isScreenFocused && isAppActive && !cameraError;

  return (
    <View style={styles.fullScreenRoot}>
      {/* Full-Screen Bleed Camera Feed */}
      {shouldRenderCamera ? (
        <CameraView
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          facing="back"
          selectedLens={
            captureMode === 'ocr' ? ultraWideLensDeviceType : undefined
          }
          zoom={
            captureMode === 'ocr'
              ? 0
              : lensMode === 'telephoto'
                ? 0.25
                : lensMode === 'telephoto3x'
                  ? 0.35
                  : 0
          }
          autofocus="on"
          enableTorch={torchEnabled}
          barcodeScannerSettings={{
            barcodeTypes: ['qr'],
          }}
          onAvailableLensesChanged={({ lenses }) => {
            setAvailableLenses(lenses ?? []);
          }}
          onCameraReady={() => {
            setCameraError(null);
            if (Platform.OS === 'ios') {
              cameraRef.current
                ?.getAvailableLensesAsync()
                .then((lenses) => setAvailableLenses(lenses ?? []))
                .catch(() => {});
            }
          }}
          onBarcodeScanned={isVerifying ? undefined : handleBarcodeScanned}
          onMountError={(err) =>
            setCameraError(
              err.message || 'Camera hardware could not be initialized.'
            )
          }
        />
      ) : (
        <View style={styles.cameraFallback}>
          <Ionicons
            name="videocam-off-outline"
            size={42}
            color="rgba(255,255,255,0.65)"
          />
          <Text style={styles.cameraFallbackText}>
            {cameraError || 'Camera paused'}
          </Text>
        </View>
      )}

      <SafeAreaView style={styles.safeArea}>
        <ConnectionBanner />

        {/* Top Floating Header: White Back Button | Title | White Close Button */}
        <View style={styles.topHeader}>
          <Pressable
            onPress={() => router.back()}
            style={styles.whiteCircleBtn}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={20} color="#140E0A" />
          </Pressable>

          <View style={styles.headerCenterBox}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Ticket Scanner
            </Text>
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {eventTitle}
            </Text>
          </View>

          <Pressable
            onPress={() => router.back()}
            style={styles.whiteCircleBtn}
            accessibilityRole="button"
            accessibilityLabel="Close QR scanner"
          >
            <Ionicons name="close" size={20} color="#140E0A" />
          </Pressable>
        </View>

        {/* Center Large White Corner Brackets + Animated Horizontal Scan Line */}
        <View style={styles.centerFrameArea} pointerEvents="none">
          <View
            style={styles.scanFrame}
            onLayout={(e: LayoutChangeEvent) => {
              const h = e.nativeEvent.layout.height;
              if (h > 0) setFrameHeight(h);
            }}
          >
            {/* 4 White Rounded Corner Brackets */}
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />

            {/* Animated Horizontal Scan Line Moving Up & Down */}
            <Animated.View
              style={[
                styles.animatedScanBar,
                {
                  transform: [
                    {
                      translateY: scanLineProgress.interpolate({
                        inputRange: [0, 1],
                        outputRange: [12, Math.max(40, frameHeight - 14)],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View style={styles.horizontalScanLine} />
              <View style={styles.scanSweepGlow} />
            </Animated.View>
          </View>
        </View>

        {/* Bottom Controls Stack: 4-Tile Mode Row + 3-Button Camera Bar */}
        <View style={styles.bottomControlsSection}>
          {/* 4 Rounded-Square Mode & Action Tiles */}
          <View style={styles.modeTilesRow}>
            <Pressable
              onPress={() => setLensMode('telephoto')}
              style={[
                styles.modeTile,
                lensMode === 'telephoto' && styles.modeTileActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel="2x Telephoto QR Scan"
              accessibilityState={{ selected: lensMode === 'telephoto' }}
            >
              <Ionicons
                name="qr-code-outline"
                size={22}
                color={lensMode === 'telephoto' ? '#140E0A' : '#FFFFFF'}
              />
              <Text
                style={[
                  styles.modeTileText,
                  lensMode === 'telephoto' && styles.modeTileTextActive,
                ]}
              >
                2x Tele
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setLensMode('telephoto3x')}
              style={[
                styles.modeTile,
                lensMode === 'telephoto3x' && styles.modeTileActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel="3x Telephoto QR Scan"
              accessibilityState={{ selected: lensMode === 'telephoto3x' }}
            >
              <Ionicons
                name="scan-outline"
                size={22}
                color={lensMode === 'telephoto3x' ? '#140E0A' : '#FFFFFF'}
              />
              <Text
                style={[
                  styles.modeTileText,
                  lensMode === 'telephoto3x' && styles.modeTileTextActive,
                ]}
              >
                3x Tele
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setLensMode('wide')}
              style={[
                styles.modeTile,
                lensMode === 'wide' && styles.modeTileActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel="1x Wide QR Scan"
              accessibilityState={{ selected: lensMode === 'wide' }}
            >
              <Ionicons
                name="expand-outline"
                size={22}
                color={lensMode === 'wide' ? '#140E0A' : '#FFFFFF'}
              />
              <Text
                style={[
                  styles.modeTileText,
                  lensMode === 'wide' && styles.modeTileTextActive,
                ]}
              >
                1x Wide
              </Text>
            </Pressable>

            {/* OCR Text Capture tile — toggles shutter to snap-and-read mode */}
            <Pressable
              onPress={() =>
                setCaptureMode((prev) => (prev === 'ocr' ? 'qr' : 'ocr'))
              }
              disabled={isVerifying || isOcrScanning}
              style={[
                styles.modeTile,
                captureMode === 'ocr' && styles.modeTileActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Capture ticket text via OCR"
              accessibilityState={{ selected: captureMode === 'ocr' }}
            >
              <Ionicons
                name="text-outline"
                size={22}
                color={captureMode === 'ocr' ? '#140E0A' : '#FFFFFF'}
              />
              <Text
                style={[
                  styles.modeTileText,
                  captureMode === 'ocr' && styles.modeTileTextActive,
                ]}
              >
                Text Scan
              </Text>
            </Pressable>
          </View>

          {/* Bottom 3-Button Shutter / Action Bar */}
          <View style={styles.shutterRow}>
            {/* Left Circular Thumbnail / History Button */}
            <Pressable
              onPress={() => router.push(`/(app)/events/${eventId}/history`)}
              disabled={isVerifying}
              style={styles.leftThumbButton}
              accessibilityRole="button"
              accessibilityLabel="View recent verification history"
            >
              {coverImage ? (
                <Image
                  source={{ uri: coverImage }}
                  style={styles.thumbImage}
                  resizeMode="cover"
                />
              ) : (
                <Ionicons name="time-outline" size={22} color="#FFFFFF" />
              )}
            </Pressable>

            {/* Center Double-Ring White Scanner Shutter Button */}
            <Pressable
              onPress={captureMode === 'ocr' ? handleCaptureOcr : () => releaseLock(true)}
              disabled={isVerifying || isOcrScanning}
              style={({ pressed }) => [
                styles.shutterOuterRing,
                captureMode === 'ocr' && styles.shutterOuterRingOcr,
                pressed && { transform: [{ scale: 0.96 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                captureMode === 'ocr'
                  ? 'Capture image and read ticket text'
                  : 'Ready to scan QR code'
              }
            >
              <View
                style={[
                  styles.shutterInnerCircle,
                  captureMode === 'ocr' && styles.shutterInnerCircleOcr,
                ]}
              >
                {isOcrScanning ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons
                    name={captureMode === 'ocr' ? 'text' : 'scan-outline'}
                    size={26}
                    color={captureMode === 'ocr' ? '#FFFFFF' : '#140E0A'}
                  />
                )}
              </View>
            </Pressable>

            {/* Right Dark Circular Torch / Flashlight Button */}
            <Pressable
              onPress={() => setTorchEnabled((prev) => !prev)}
              style={[
                styles.rightDarkCircleButton,
                torchEnabled && styles.rightDarkCircleButtonActive,
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                torchEnabled ? 'Turn off flashlight' : 'Turn on flashlight'
              }
              accessibilityState={{ selected: torchEnabled }}
            >
              <Ionicons
                name={torchEnabled ? 'flashlight' : 'flashlight-outline'}
                size={21}
                color={torchEnabled ? '#140E0A' : '#FFFFFF'}
              />
            </Pressable>
          </View>
        </View>

        {/* OCR mode hint banner */}
        {captureMode === 'ocr' && !isVerifying && (
          <View style={styles.ocrModeBanner} pointerEvents="none">
            <Ionicons name="text-outline" size={14} color="#140E0A" />
            <Text style={styles.ocrModeBannerText}>
              Point at the TKT… or #TKT… ticket ID and press the shutter
            </Text>
          </View>
        )}

        {/* Full-screen Loading Overlay during Server Verification */}
        {isVerifying && (
          <View
            style={styles.verifyingOverlay}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Verifying ticket with server"
          >
            <View style={styles.verifyingCard}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.verifyingTitle}>Verifying Ticket…</Text>
              <Text style={styles.verifyingSub}>
                Checking validity & redeeming on BlacVolta server
              </Text>
            </View>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  fullScreenRoot: {
    flex: 1,
    backgroundColor: '#0E0B09',
  },
  safeArea: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 8,
    gap: 12,
  },
  whiteCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 4,
  },
  headerCenterBox: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: FONTS.regular,
    fontSize: 17,
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontFamily: FONTS.light,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.8)',
    marginTop: 1,
  },
  cameraFallback: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#1A130E',
  },
  cameraFallbackText: {
    fontFamily: FONTS.light,
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 14,
    marginTop: 10,
    textAlign: 'center',
  },
  centerFrameArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  scanFrame: {
    width: '88%',
    maxWidth: 340,
    aspectRatio: 1,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderColor: '#FFFFFF',
    borderWidth: 3,
    zIndex: 2,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 28,
  },
  topRight: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 28,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 28,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 28,
  },
  animatedScanBar: {
    position: 'absolute',
    top: 0,
    left: -14,
    right: -14,
    alignItems: 'center',
  },
  horizontalScanLine: {
    width: '100%',
    height: 2.5,
    backgroundColor: '#FFFFFF',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 8,
    elevation: 4,
  },
  scanSweepGlow: {
    width: '92%',
    height: 36,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
  },
  bottomControlsSection: {
    paddingHorizontal: 20,
    paddingBottom: 18,
    gap: 22,
  },
  modeTilesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
  },
  modeTile: {
    flex: 1,
    height: 76,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modeTileActive: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
  },
  modeTileText: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  modeTileTextActive: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
  },
  shutterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 12,
  },
  leftThumbButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  shutterOuterRing: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  shutterOuterRingOcr: {
    borderColor: 'rgba(255, 200, 100, 0.9)',
    shadowColor: 'rgba(255, 200, 100, 0.6)',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 6,
  },
  shutterInnerCircle: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInnerCircleOcr: {
    backgroundColor: '#B87333', // warm copper — signals OCR mode
  },
  ocrModeBanner: {
    position: 'absolute',
    bottom: 180,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 200, 80, 0.92)',
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
    alignSelf: 'center',
  },
  ocrModeBannerText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: '#140E0A',
    flex: 1,
  },
  rightDarkCircleButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(14, 14, 16, 0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rightDarkCircleButtonActive: {
    backgroundColor: '#FFFFFF',
  },
  verifyingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(14, 10, 8, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  verifyingCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 32,
    padding: 28,
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
  },
  verifyingTitle: {
    fontFamily: FONTS.regular,
    fontSize: 19,
    color: '#FFFFFF',
    marginTop: 16,
  },
  verifyingSub: {
    fontFamily: FONTS.light,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.78)',
    textAlign: 'center',
    marginTop: 6,
  },
  permissionContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
  },
  iconBadge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.surfaceLightGlass,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  permissionTitle: {
    fontFamily: FONTS.regular,
    fontSize: 24,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  permissionDesc: {
    fontFamily: FONTS.light,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.82)',
    textAlign: 'center',
    lineHeight: 21,
    marginTop: 10,
    marginBottom: 24,
  },
  primaryBtn: {
    width: '100%',
    height: 56,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 12,
  },
  primaryBtnText: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
    fontSize: 15,
  },
  secondaryBtn: {
    width: '100%',
    height: 56,
    backgroundColor: COLORS.surface,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  secondaryBtnText: {
    fontFamily: FONTS.regular,
    color: '#FFFFFF',
    fontSize: 14.5,
  },
});
