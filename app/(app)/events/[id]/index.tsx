import React, { useMemo, useState } from 'react';
import {
  Image,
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
import {
  computeEventMetrics,
  evaluateEventEligibility,
} from '@/domain/eventEligibility';
import { useAuth } from '@/context/AuthContext';
import { useEventVerification } from '@/context/EventVerificationContext';
import { AmbientScreenBackground } from '@/components/AmbientScreenBackground';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { VerificationOutcomeVisualConfig } from '@/components/StatusBadge';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

/**
 * Required Screen 4: Event Details (Bento & Frosted Glass Layout)
 * Clean atmospheric backdrop without any dark overlay scrim above the page content.
 */
export default function EventDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const eventId = Number(id);
  const router = useRouter();
  const { user } = useAuth();
  const { getEventById, history } = useEventVerification();
  const [showTiersAndLogs, setShowTiersAndLogs] = useState(false);

  const event = getEventById(eventId);

  const eventHistory = useMemo(
    () => history.filter((item) => Number(item.eventId) === eventId),
    [eventId, history]
  );

  if (!event) {
    return (
      <AmbientScreenBackground>
        <SafeAreaView style={styles.safeArea}>
          <ConnectionBanner />
          <View style={styles.topBar}>
            <Pressable
              onPress={() => router.back()}
              style={styles.iconCircleBtn}
              accessibilityRole="button"
              accessibilityLabel="Go back to events list"
            >
              <Ionicons
                name="return-up-back-outline"
                size={24}
                color="#FFFFFF"
              />
            </Pressable>
          </View>
          <View style={styles.missingContainer}>
            <Ionicons
              name="alert-circle-outline"
              size={48}
              color={COLORS.warningText}
            />
            <Text style={styles.missingTitle}>Event Details Unavailable</Text>
            <Text style={styles.missingSubtitle}>
              This event could not be found in your current session or you may
              not have permission to access it.
            </Text>
            <Pressable
              onPress={() => router.replace('/(app)/events')}
              style={styles.primaryActionBtn}
              accessibilityRole="button"
            >
              <Text style={styles.primaryActionText}>Return to Event List</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </AmbientScreenBackground>
    );
  }

  const eligibility = evaluateEventEligibility(event);
  const metrics = computeEventMetrics(event);

  let heroDateLabel = event.start_date;
  let timeRangeLabel = '';
  let shortDayTag = eligibility.label;
  let durationOrStatusTag = 'Gate Check-In';

  try {
    const startParsed = parseISO(event.start_date);
    const endParsed = parseISO(event.end_date);
    heroDateLabel = format(startParsed, 'd MMMM');
    timeRangeLabel = `${format(startParsed, 'h:mm a')} - ${format(
      endParsed,
      'h:mm a'
    )}`;
    shortDayTag =
      eligibility.operationalState === 'ongoing'
        ? 'Today'
        : format(startParsed, 'MMM d');

    const diffMins = Math.max(
      0,
      Math.round((endParsed.getTime() - startParsed.getTime()) / 60000)
    );
    if (diffMins > 0 && diffMins < 180) {
      durationOrStatusTag = `${diffMins} Minutes`;
    } else if (diffMins >= 180 && diffMins <= 1440) {
      durationOrStatusTag = `${Math.round(diffMins / 60)} Hours`;
    } else {
      durationOrStatusTag = eligibility.label;
    }
  } catch {
    // Keep fallbacks
  }

  const venueName =
    event.location?.name ||
    event.venue ||
    event.location?.city ||
    'Venue TBA';
  const venueAddress =
    event.location?.formatted_address ||
    [
      event.location?.address_line_1,
      event.location?.city,
      event.location?.country,
    ]
      .filter(Boolean)
      .join(', ');

  const coverImage = event.featured_image_url || event.banner_image_url;

  const checkedInCount =
    metrics.checkedInCount !== null
      ? metrics.checkedInCount
      : eventHistory.filter((h) => h.status === 'ACCEPTED').length;

  const ticketsMetricValue =
    metrics.totalSold ?? metrics.totalCapacity ?? event.tickets?.length ?? 0;
  const ticketsMetricUnit =
    metrics.totalSold !== null
      ? 'Sold'
      : metrics.totalCapacity !== null
      ? 'Capacity'
      : 'Tiers';

  const handleOpenScanner = () => {
    if (!eligibility.canScan) return;
    router.push(`/(app)/events/${event.id}/scan`);
  };

  const handleOpenManualEntry = () => {
    if (!eligibility.canScan) return;
    router.push(`/(app)/events/${event.id}/manual-entry`);
  };

  const handleOpenHistory = () => {
    router.push(`/(app)/events/${event.id}/history`);
  };

  return (
    <AmbientScreenBackground imageUri={coverImage}>
      <SafeAreaView style={styles.safeArea}>
        <ConnectionBanner />

        {/* Minimal Top Header */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={styles.iconCircleBtn}
            accessibilityRole="button"
            accessibilityLabel="Back to Events"
          >
            <Ionicons
              name="return-up-back-outline"
              size={24}
              color="#FFFFFF"
            />
          </Pressable>

          <Pressable
            onPress={() => router.push('/(app)/profile')}
            style={styles.avatarBtn}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            {coverImage ? (
              <Image
                source={{ uri: coverImage }}
                style={styles.avatarImage}
                resizeMode="cover"
              />
            ) : (
              <Ionicons name="person" size={20} color="#FFFFFF" />
            )}
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Large Editorial Date Heading */}
          <Text style={styles.heroDateTitle}>{heroDateLabel}</Text>

          {/* 2-Column Bento Row */}
          <View style={styles.bentoRow}>
            {/* Left Frosted Glass Squircle: Checked In */}
            <Pressable
              onPress={handleOpenHistory}
              style={styles.bentoGlassCard}
              accessibilityRole="button"
              accessibilityLabel={`${checkedInCount} Checked in attendees`}
            >
              <Text style={styles.bentoCardLabel}>CHECK-INS</Text>
              <View style={styles.bentoMetricRow}>
                <Text style={styles.bentoMetricValue}>
                  {Number(checkedInCount).toLocaleString()}
                </Text>
                <Text style={styles.bentoMetricUnit}>Admitted</Text>
              </View>
            </Pressable>

            {/* Right Image-Backed Squircle: Tickets / Capacity */}
            <Pressable
              onPress={() => setShowTiersAndLogs((prev) => !prev)}
              style={styles.bentoImageCard}
              accessibilityRole="button"
              accessibilityLabel={`${ticketsMetricValue} ${ticketsMetricUnit}`}
            >
              {coverImage ? (
                <>
                  <Image
                    source={{ uri: coverImage }}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                  <View
                    pointerEvents="none"
                    style={styles.bentoImageOverlay}
                  />
                </>
              ) : null}
              <Text style={styles.bentoCardLabel}>TICKETS</Text>
              <View style={styles.bentoMetricRow}>
                <Text style={styles.bentoMetricValue}>
                  {Number(ticketsMetricValue).toLocaleString()}
                </Text>
                <Text style={styles.bentoMetricUnit}>{ticketsMetricUnit}</Text>
              </View>
            </Pressable>
          </View>

          {/* Middle Pill Bar (Manual Code Entry / Notes Quick Action) */}
          <Pressable
            onPress={
              eligibility.canScan
                ? handleOpenManualEntry
                : () => setShowTiersAndLogs((prev) => !prev)
            }
            style={({ pressed }) => [
              styles.middlePillBar,
              pressed && { opacity: 0.88 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              eligibility.canScan
                ? 'Enter ticket code manually'
                : 'Toggle event details and ticket tiers'
            }
          >
            <Text style={styles.middlePillLabel}>
              {eligibility.canScan ? 'MANUAL TICKET CODE' : 'EVENT TIERS & LOGS'}
            </Text>
            <View style={styles.middlePillPlusCircle}>
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </View>
          </Pressable>

          {/* Featured Event Schedule & Venue Glass Card */}
          <View style={styles.featuredEventCard}>
            <View style={styles.featuredTopRow}>
              <Text style={styles.featuredTimeText}>
                {timeRangeLabel || eligibility.label}
              </Text>

              {/* Overlapping Mini Badges + Count Pill */}
              <Pressable
                onPress={handleOpenHistory}
                style={styles.avatarStackCluster}
                accessibilityRole="button"
                accessibilityLabel="View verification history"
              >
                <View style={[styles.stackDot, styles.stackDot1]}>
                  <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                </View>
                <View style={[styles.stackDot, styles.stackDot2]}>
                  <Ionicons name="qr-code-outline" size={11} color="#FFFFFF" />
                </View>
                <View style={styles.stackCountCircle}>
                  <Text style={styles.stackCountText}>
                    {eventHistory.length || event.tickets?.length || 1}
                  </Text>
                </View>
              </Pressable>
            </View>

            <View style={styles.featuredTitleBlock}>
              <Text style={styles.featuredEventTitle} numberOfLines={2}>
                {event.title}{' '}
                <Text style={styles.featuredCategoryInline}>
                  {event.category || user?.role || 'Gate'}
                </Text>
              </Text>
              <Text style={styles.featuredVenueSubtitle} numberOfLines={2}>
                {venueName}
                {venueAddress ? ` • ${venueAddress}` : ''}
              </Text>
            </View>

            <View style={styles.featuredBottomRow}>
              <View style={styles.featuredPillsGroup}>
                <View style={styles.miniDarkTag}>
                  <Text style={styles.miniDarkTagText}>{shortDayTag}</Text>
                </View>
                <View style={styles.miniDarkTag}>
                  <Text style={styles.miniDarkTagText}>
                    {durationOrStatusTag}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() => setShowTiersAndLogs((prev) => !prev)}
                style={styles.diagonalArrowBtn}
                accessibilityRole="button"
                accessibilityLabel="Expand ticket tiers and recent verifications"
              >
                <Ionicons
                  name="arrow-up-outline"
                  size={17}
                  color="#FFFFFF"
                  style={{ transform: [{ rotate: '45deg' }] }}
                />
              </Pressable>
            </View>
          </View>

          {/* Eligibility Notice if Scanning is Locked */}
          {!eligibility.canScan && (
            <View
              style={styles.lockedGlassBanner}
              accessible
              accessibilityRole="alert"
            >
              <Ionicons
                name="lock-closed-outline"
                size={18}
                color={COLORS.warningText}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.lockedBannerTitle}>
                  Scanning Locked • {eligibility.label}
                </Text>
                <Text style={styles.lockedBannerSub}>
                  {eligibility.reason ||
                    'This event is not currently accepting gate check-ins.'}
                </Text>
              </View>
            </View>
          )}

          {/* Expandable Ticket Tiers & Recent Scans Section */}
          {(showTiersAndLogs || eventHistory.length > 0) && (
            <View style={styles.expandedDetailsCard}>
              {Array.isArray(event.tickets) && event.tickets.length > 0 && (
                <View style={styles.tiersBlock}>
                  <Text style={styles.expandedSectionLabel}>TICKET TIERS</Text>
                  {event.tickets.map((tier) => (
                    <View key={String(tier.id)} style={styles.glassListRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.glassListPrimary}>{tier.name}</Text>
                        <Text style={styles.glassListSecondary}>
                          {tier.currency} {tier.price} • {tier.status}
                        </Text>
                      </View>
                      <Text style={styles.glassListRight}>
                        {tier.quantity_sold} / {tier.quantity_total}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.recentScansBlock}>
                <View style={styles.recentHeaderRow}>
                  <Text style={styles.expandedSectionLabel}>
                    RECENT VERIFICATIONS
                  </Text>
                  <Pressable onPress={handleOpenHistory}>
                    <Text style={styles.viewAllText}>View All</Text>
                  </Pressable>
                </View>

                {eventHistory.length === 0 ? (
                  <Text style={styles.emptyScansText}>
                    No tickets scanned on this device yet.
                  </Text>
                ) : (
                  eventHistory.slice(0, 3).map((item) => {
                    const visual = VerificationOutcomeVisualConfig(item.status);
                    return (
                      <View key={item.id} style={styles.glassListRow}>
                        <Ionicons
                          name={visual.icon}
                          size={18}
                          color={visual.textColor}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.glassListPrimary}>
                            {item.maskedTicketReference}
                          </Text>
                          <Text style={styles.glassListSecondary}>
                            {item.title}
                          </Text>
                        </View>
                        <Text style={styles.glassListRight}>
                          {format(parseISO(item.verifiedAt), 'h:mm a')}
                        </Text>
                      </View>
                    );
                  })
                )}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Floating Bottom Pill Dock */}
        <View style={styles.floatingDockContainer}>
          <View style={styles.floatingDock}>
            {/* Left Active White Pill: QR Camera Scan */}
            <Pressable
              onPress={handleOpenScanner}
              disabled={!eligibility.canScan}
              style={({ pressed }) => [
                styles.dockActiveWhitePill,
                !eligibility.canScan && styles.dockPillDisabled,
                pressed && { opacity: 0.9 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                eligibility.canScan
                  ? 'Start QR Camera Scanner'
                  : 'QR Scanner Unavailable'
              }
            >
              <Ionicons
                name={eligibility.canScan ? 'qr-code' : 'lock-closed'}
                size={22}
                color="#09090B"
              />
            </Pressable>

            {/* Middle Dock Button: Manual Ticket Code Entry */}
            <Pressable
              onPress={handleOpenManualEntry}
              disabled={!eligibility.canScan}
              style={({ pressed }) => [
                styles.dockIconBtn,
                !eligibility.canScan && { opacity: 0.45 },
                pressed && { opacity: 0.7 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Enter Ticket Code Manually"
            >
              <Ionicons name="list-outline" size={24} color="#FFFFFF" />
            </Pressable>

            {/* Right Dock Button: Verification History */}
            <Pressable
              onPress={handleOpenHistory}
              style={({ pressed }) => [
                styles.dockIconBtn,
                pressed && { opacity: 0.7 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="View Verification History"
            >
              <Ionicons name="people-outline" size={23} color="#FFFFFF" />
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
    paddingBottom: 6,
  },
  iconCircleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 118,
    gap: 14,
  },
  heroDateTitle: {
    fontFamily: FONTS.light,
    fontSize: 40,
    lineHeight: 48,
    color: '#FFFFFF',
    letterSpacing: -0.5,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  bentoRow: {
    flexDirection: 'row',
    gap: 14,
  },
  bentoGlassCard: {
    flex: 1,
    height: 148,
    borderRadius: 30,
    backgroundColor: COLORS.surfaceLightGlass,
    padding: 20,
    justifyContent: 'space-between',
  },
  bentoImageCard: {
    flex: 1,
    height: 148,
    borderRadius: 30,
    backgroundColor: 'rgba(40, 32, 26, 0.48)',
    padding: 20,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  bentoImageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(18, 12, 8, 0.34)',
  },
  bentoCardLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(255, 255, 255, 0.9)',
    textTransform: 'uppercase',
  },
  bentoMetricRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  bentoMetricValue: {
    fontFamily: FONTS.light,
    fontSize: 28,
    color: '#FFFFFF',
  },
  bentoMetricUnit: {
    fontFamily: FONTS.light,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.88)',
  },
  middlePillBar: {
    height: 70,
    borderRadius: 28,
    backgroundColor: COLORS.surfacePillGlass,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  middlePillLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    letterSpacing: 1.3,
    color: 'rgba(255, 255, 255, 0.88)',
    textTransform: 'uppercase',
  },
  middlePillPlusCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredEventCard: {
    borderRadius: 34,
    backgroundColor: COLORS.surface,
    padding: 24,
    gap: 18,
  },
  featuredTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  featuredTimeText: {
    fontFamily: FONTS.light,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.82)',
    letterSpacing: 0.2,
  },
  avatarStackCluster: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stackDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackDot1: {
    backgroundColor: 'rgba(16, 185, 129, 0.5)',
    marginRight: -6,
    zIndex: 3,
  },
  stackDot2: {
    backgroundColor: 'rgba(245, 158, 11, 0.5)',
    marginRight: -6,
    zIndex: 2,
  },
  stackCountCircle: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    zIndex: 1,
  },
  stackCountText: {
    fontFamily: FONTS.medium,
    fontSize: 10.5,
    color: '#FFFFFF',
  },
  featuredTitleBlock: {
    gap: 4,
  },
  featuredEventTitle: {
    fontFamily: FONTS.regular,
    fontSize: 24,
    lineHeight: 31,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  featuredCategoryInline: {
    fontFamily: FONTS.light,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.75)',
  },
  featuredVenueSubtitle: {
    fontFamily: FONTS.light,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  featuredBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  featuredPillsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniDarkTag: {
    backgroundColor: 'rgba(9, 9, 11, 0.38)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  miniDarkTagText: {
    fontFamily: FONTS.regular,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.92)',
  },
  diagonalArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lockedGlassBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 24,
    backgroundColor: COLORS.warningBg,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  lockedBannerTitle: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: COLORS.warningText,
  },
  lockedBannerSub: {
    fontFamily: FONTS.light,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.88)',
    marginTop: 2,
  },
  expandedDetailsCard: {
    borderRadius: 30,
    backgroundColor: COLORS.surface,
    padding: 20,
    gap: 18,
  },
  tiersBlock: {
    gap: 10,
  },
  recentScansBlock: {
    gap: 10,
  },
  recentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  expandedSectionLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(255, 255, 255, 0.75)',
    textTransform: 'uppercase',
  },
  viewAllText: {
    fontFamily: FONTS.medium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  glassListRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  glassListPrimary: {
    fontFamily: FONTS.medium,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  glassListSecondary: {
    fontFamily: FONTS.light,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.72)',
  },
  glassListRight: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.88)',
  },
  emptyScansText: {
    fontFamily: FONTS.light,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.68)',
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 20,
    elevation: 8,
  },
  dockActiveWhitePill: {
    width: 96,
    height: 60,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockPillDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
  },
  dockIconBtn: {
    flex: 1,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  missingTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: 20,
    color: COLORS.textPrimary,
    marginTop: 14,
  },
  missingSubtitle: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  primaryActionBtn: {
    marginTop: 22,
    backgroundColor: COLORS.brandPrimary,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 999,
  },
  primaryActionText: {
    fontFamily: FONTS.semiBold,
    color: COLORS.brandPrimaryText,
    fontSize: 14,
  },
});
