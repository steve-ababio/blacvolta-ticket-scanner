import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { format, parseISO } from 'date-fns';
import { useEventVerification } from '@/context/EventVerificationContext';
import { useTicketVerification } from '@/hooks/useTicketVerification';
import { AmbientScreenBackground } from '@/components/AmbientScreenBackground';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { VerificationOutcomeVisualConfig } from '@/components/StatusBadge';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

/**
 * Required Screen 7: Verification Result
 * Ambient frosted-glass squircle layout with high-contrast status hero,
 * audit reference card, and floating bottom pill dock.
 */
export default function VerificationResultScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const eventId = Number(id);
  const router = useRouter();

  const {
    getEventById,
    lastVerificationResult,
    lastRawPayload,
    clearVerificationResult,
  } = useEventVerification();
  const { isVerifying, verifyTicket } = useTicketVerification();
  const event = getEventById(eventId);
  const coverImage = event?.featured_image_url || event?.banner_image_url;

  if (!lastVerificationResult) {
    return (
      <AmbientScreenBackground imageUri={coverImage}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.missingBox}>
            <Text style={styles.missingText}>
              No active verification result.
            </Text>
            <Pressable
              onPress={() => router.replace(`/(app)/events/${eventId}/scan`)}
              style={styles.primaryActionBtn}
            >
              <Text style={styles.primaryActionText}>Back to Scanner</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </AmbientScreenBackground>
    );
  }

  const visual = VerificationOutcomeVisualConfig(lastVerificationResult.status);

  let formattedVerifiedTime = lastVerificationResult.verifiedAt;
  try {
    formattedVerifiedTime = format(
      parseISO(lastVerificationResult.verifiedAt),
      'MMM d, yyyy • h:mm:ss a'
    );
  } catch {
    // Keep ISO
  }

  let formattedPriorUseTime: string | null = null;
  if (lastVerificationResult.previouslyUsedAt) {
    try {
      formattedPriorUseTime = format(
        parseISO(lastVerificationResult.previouslyUsedAt),
        'MMM d, yyyy • h:mm:ss a'
      );
    } catch {
      formattedPriorUseTime = lastVerificationResult.previouslyUsedAt;
    }
  }

  const handleRetrySameRequest = async () => {
    if (!lastRawPayload) return;
    await verifyTicket({
      rawInput: lastRawPayload.rawInput,
      source: lastRawPayload.source,
      eventId: lastRawPayload.eventId,
      eventTitle: lastRawPayload.eventTitle,
      eventLocation: lastRawPayload.eventLocation,
      existingIdempotencyKey: lastRawPayload.idempotencyKey,
    });
  };

  const handleScanNext = () => {
    clearVerificationResult();
    router.replace(`/(app)/events/${eventId}/scan`);
  };

  const handleManualNext = () => {
    clearVerificationResult();
    router.replace(`/(app)/events/${eventId}/manual-entry`);
  };

  const handleDoneToEvent = () => {
    clearVerificationResult();
    router.replace(`/(app)/events/${eventId}`);
  };

  return (
    <AmbientScreenBackground imageUri={coverImage}>
      <SafeAreaView style={styles.safeArea}>
        <ConnectionBanner />

        <View style={styles.topBar}>
          <Pressable
            onPress={handleDoneToEvent}
            style={styles.iconCircleBtn}
            accessibilityRole="button"
            accessibilityLabel="Return to Event Details"
          >
            <Ionicons
              name="return-up-back-outline"
              size={24}
              color="#FFFFFF"
            />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* High-Contrast Status Hero Squircle */}
          <View
            style={[styles.outcomeHero, { backgroundColor: visual.bg }]}
            accessible
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
          >
            <View style={styles.statusPill}>
              <Text style={[styles.statusPillText, { color: visual.textColor }]}>
                {visual.badgeLabel}
              </Text>
            </View>

            <Ionicons
              name={visual.icon}
              size={84}
              color={visual.solidColor}
              style={styles.heroIcon}
            />

            <Text style={styles.outcomeTitle}>
              {lastVerificationResult.title}
            </Text>
            <Text style={styles.outcomeMessage}>
              {lastVerificationResult.message}
            </Text>
          </View>

          {/* Retry Pill if Network Error */}
          {lastVerificationResult.canRetry && lastRawPayload ? (
            <Pressable
              onPress={handleRetrySameRequest}
              disabled={isVerifying}
              style={({ pressed }) => [
                styles.retryBtn,
                pressed && { opacity: 0.9 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Retry ticket verification"
            >
              {isVerifying ? (
                <ActivityIndicator size="small" color="#140E0A" />
              ) : (
                <>
                  <Ionicons name="refresh" size={20} color="#140E0A" />
                  <Text style={styles.retryBtnText}>
                    Retry Verification Now
                  </Text>
                </>
              )}
            </Pressable>
          ) : null}

          {/* Audit & Reference Metadata Frosted Glass Card */}
          <View style={styles.detailsCard}>
            <Text style={styles.sectionLabel}>VERIFICATION RECORD</Text>

            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Ticket Reference</Text>
              <Text
                style={styles.metaMonoValue}
                numberOfLines={1}
                ellipsizeMode="middle"
              >
                {lastVerificationResult.ticketReference}
              </Text>
            </View>

            {lastVerificationResult.ticketTierName ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Ticket Tier</Text>
                <Text style={styles.metaValue}>
                  {lastVerificationResult.ticketTierName}
                </Text>
              </View>
            ) : null}

            {lastVerificationResult.eventTitle ? (
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Event</Text>
                <Text style={styles.metaValue} numberOfLines={2}>
                  {lastVerificationResult.eventTitle}
                </Text>
              </View>
            ) : null}

            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Method</Text>
              <Text style={styles.metaValue}>
                {lastVerificationResult.source === 'QR_SCAN'
                  ? 'Camera QR Scan'
                  : 'Manual Code Entry'}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>Checked At</Text>
              <Text style={styles.metaValue}>{formattedVerifiedTime}</Text>
            </View>

            {formattedPriorUseTime ? (
              <View style={[styles.metaRow, styles.priorUseHighlight]}>
                <Text style={[styles.metaLabel, { color: COLORS.warningText }]}>
                  Previously Used At
                </Text>
                <Text style={[styles.metaValue, { color: COLORS.warningText }]}>
                  {formattedPriorUseTime}
                </Text>
              </View>
            ) : null}
          </View>
        </ScrollView>

        {/* Floating Bottom Pill Dock */}
        <View style={styles.floatingDockContainer}>
          <View style={styles.floatingDock}>
            <Pressable
              onPress={handleScanNext}
              style={({ pressed }) => [
                styles.dockActiveWhitePill,
                pressed && { opacity: 0.9 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Scan Next Ticket"
            >
              <Ionicons name="qr-code" size={20} color="#140E0A" />
              <Text style={styles.dockActiveWhiteText}>Scan Next</Text>
            </Pressable>

            <Pressable
              onPress={handleManualNext}
              style={styles.dockIconBtn}
              accessibilityRole="button"
              accessibilityLabel="Enter Another Code"
            >
              <Ionicons name="list-outline" size={23} color="#FFFFFF" />
            </Pressable>

            <Pressable
              onPress={handleDoneToEvent}
              style={styles.dockIconBtn}
              accessibilityRole="button"
              accessibilityLabel="Return to Event Details"
            >
              <Ionicons
                name="checkmark-done-outline"
                size={23}
                color="#FFFFFF"
              />
            </Pressable>
          </View>
        </View>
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
    paddingBottom: 4,
  },
  iconCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 118,
    gap: 14,
  },
  outcomeHero: {
    borderRadius: 34,
    padding: 28,
    alignItems: 'center',
  },
  statusPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(9, 9, 11, 0.45)',
    marginBottom: 16,
  },
  statusPillText: {
    fontFamily: FONTS.semiBold,
    fontSize: 11.5,
    letterSpacing: 0.8,
  },
  heroIcon: {
    marginBottom: 12,
  },
  outcomeTitle: {
    fontFamily: FONTS.regular,
    fontSize: 28,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  outcomeMessage: {
    fontFamily: FONTS.light,
    fontSize: 14.5,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 22,
  },
  retryBtn: {
    height: 56,
    borderRadius: 999,
    backgroundColor: COLORS.warningSolid,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  retryBtnText: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
    fontSize: 15,
  },
  detailsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 34,
    padding: 22,
    gap: 10,
  },
  sectionLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(255, 255, 255, 0.72)',
    marginBottom: 4,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
    overflow: 'hidden',
  },
  priorUseHighlight: {
    backgroundColor: COLORS.warningBg,
  },
  metaLabel: {
    fontFamily: FONTS.light,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.78)',
    flexShrink: 0,
  },
  metaValue: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    color: '#FFFFFF',
    textAlign: 'right',
    flex: 1,
    flexShrink: 1,
  },
  metaMonoValue: {
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: '#FFFFFF',
    letterSpacing: 0.4,
    textAlign: 'right',
    flex: 1,
    flexShrink: 1,
  },
  floatingDockContainer: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 18,
  },
  floatingDock: {
    height: 76,
    borderRadius: 999,
    backgroundColor: COLORS.dockBg,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dockActiveWhitePill: {
    height: 60,
    paddingHorizontal: 22,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dockActiveWhiteText: {
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: '#140E0A',
  },
  dockIconBtn: {
    flex: 1,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 16,
  },
  missingText: {
    fontFamily: FONTS.light,
    color: 'rgba(255,255,255,0.8)',
    fontSize: 15,
  },
  primaryActionBtn: {
    height: 54,
    paddingHorizontal: 24,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
    fontSize: 14.5,
  },
});
