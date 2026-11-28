import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEventVerification } from '@/context/EventVerificationContext';
import { useTicketVerification } from '@/hooks/useTicketVerification';
import { AmbientScreenBackground } from '@/components/AmbientScreenBackground';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

/**
 * Required Screen 6: Ticket-Code Entry (Manual Verification)
 * Ambient frosted-glass squircle layout matching the reference design.
 */
export default function ManualTicketCodeEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const eventId = Number(id);
  const router = useRouter();

  const { getEventById } = useEventVerification();
  const event = getEventById(eventId);
  const { isVerifying, verifyTicket } = useTicketVerification();

  const [ticketCode, setTicketCode] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const eventTitle = event?.title || `Event #${eventId}`;
  const eventLocation =
    event?.location?.name || event?.venue || 'Main Entrance';
  const coverImage = event?.featured_image_url || event?.banner_image_url;

  const handleVerifyCode = async () => {
    setValidationError(null);
    const trimmed = ticketCode.trim().toUpperCase();

    if (!trimmed) {
      setValidationError('Please enter or paste a ticket code.');
      return;
    }

    if (trimmed.length < 3) {
      setValidationError(
        'Ticket code is too short. Please enter the full ticket number.'
      );
      return;
    }

    const result = await verifyTicket({
      rawInput: trimmed,
      source: 'MANUAL_CODE',
      eventId,
      eventTitle,
      eventLocation,
    });

    if (result) {
      router.push(`/(app)/events/${eventId}/result`);
    }
  };

  return (
    <AmbientScreenBackground imageUri={coverImage}>
      <SafeAreaView style={styles.safeArea}>
        <ConnectionBanner />

        {/* Minimal Top Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={styles.iconCircleBtn}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <Ionicons
              name="return-up-back-outline"
              size={24}
              color="#FFFFFF"
            />
          </Pressable>

          <Pressable
            onPress={() => router.replace(`/(app)/events/${eventId}/scan`)}
            style={styles.switchScannerBtn}
            accessibilityRole="button"
            accessibilityLabel="Switch to QR camera scanner"
          >
            <Ionicons name="qr-code-outline" size={17} color="#FFFFFF" />
            <Text style={styles.switchScannerText}>QR Scanner</Text>
          </Pressable>
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 24}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.heroTitle}>Ticket Code</Text>

            <View style={styles.eventGlassPill}>
              <View style={{ flex: 1 }}>
                <Text style={styles.eventContextLabel}>VERIFYING FOR EVENT</Text>
                <Text style={styles.eventTitle} numberOfLines={1}>
                  {eventTitle}
                </Text>
                <Text style={styles.eventVenue} numberOfLines={1}>
                  {eventLocation}
                </Text>
              </View>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionLabel}>MANUAL REDEMPTION</Text>
              <Text style={styles.subheading}>
                Enter or paste the attendee’s ticket number to verify and
                redeem directly with the BlacVolta server.
              </Text>

              {validationError ? (
                <View
                  style={styles.errorBanner}
                  accessible
                  accessibilityRole="alert"
                >
                  <Ionicons
                    name="alert-circle"
                    size={18}
                    color={COLORS.dangerText}
                  />
                  <Text style={styles.errorText}>{validationError}</Text>
                </View>
              ) : null}

              <View style={styles.inputContainer}>
                <TextInput
                  value={ticketCode}
                  onChangeText={(val) => {
                    setTicketCode(val.toUpperCase());
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="e.g. BV-2026-84920"
                  placeholderTextColor="rgba(255,255,255,0.45)"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  editable={!isVerifying}
                  onSubmitEditing={handleVerifyCode}
                  returnKeyType="done"
                  style={styles.codeInput}
                  accessibilityLabel="Ticket Code Input"
                />
                {ticketCode.length > 0 && !isVerifying && (
                  <Pressable
                    onPress={() => {
                      setTicketCode('');
                      setValidationError(null);
                    }}
                    style={styles.clearButton}
                    accessibilityRole="button"
                    accessibilityLabel="Clear ticket code"
                  >
                    <Ionicons
                      name="close-circle"
                      size={22}
                      color="rgba(255,255,255,0.75)"
                    />
                  </Pressable>
                )}
              </View>

              <Pressable
                onPress={handleVerifyCode}
                disabled={isVerifying || ticketCode.trim().length === 0}
                style={({ pressed }) => [
                  styles.submitButton,
                  (isVerifying || ticketCode.trim().length === 0) &&
                    styles.submitDisabled,
                  pressed && { opacity: 0.9 },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Verify Ticket"
              >
                {isVerifying ? (
                  <View style={styles.btnContent}>
                    <ActivityIndicator size="small" color="#140E0A" />
                    <Text style={styles.submitText}>Verifying with Server…</Text>
                  </View>
                ) : (
                  <View style={styles.btnContent}>
                    <Ionicons
                      name="shield-checkmark"
                      size={20}
                      color="#140E0A"
                    />
                    <Text style={styles.submitText}>
                      Verify & Check In Ticket
                    </Text>
                  </View>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </AmbientScreenBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 6,
  },
  iconCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchScannerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceLightGlass,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
  },
  switchScannerText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 64,
    flexGrow: 1,
    gap: 14,
  },
  heroTitle: {
    fontFamily: FONTS.light,
    fontSize: 38,
    lineHeight: 46,
    color: '#FFFFFF',
    letterSpacing: -0.5,
    paddingHorizontal: 4,
    marginBottom: 4,
  },
  eventGlassPill: {
    backgroundColor: COLORS.surfaceLightGlass,
    borderRadius: 28,
    padding: 20,
  },
  eventContextLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    color: 'rgba(255,255,255,0.8)',
    letterSpacing: 1.2,
  },
  eventTitle: {
    fontFamily: FONTS.regular,
    fontSize: 20,
    color: '#FFFFFF',
    marginTop: 6,
  },
  eventVenue: {
    fontFamily: FONTS.light,
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 2,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    padding: 24,
  },
  sectionLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(255,255,255,0.78)',
  },
  subheading: {
    fontFamily: FONTS.light,
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.78)',
    lineHeight: 20,
    marginTop: 8,
    marginBottom: 20,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerBg,
    borderRadius: 18,
    padding: 14,
    marginBottom: 16,
  },
  errorText: {
    fontFamily: FONTS.regular,
    color: COLORS.dangerText,
    fontSize: 13,
    flex: 1,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 22,
    paddingHorizontal: 18,
    height: 62,
    marginBottom: 18,
  },
  codeInput: {
    flex: 1,
    fontFamily: FONTS.medium,
    color: '#FFFFFF',
    fontSize: 19,
    letterSpacing: 1.4,
  },
  clearButton: {
    paddingLeft: 10,
  },
  submitButton: {
    height: 58,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitDisabled: {
    opacity: 0.45,
  },
  btnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  submitText: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
    fontSize: 15,
  },
});
