import React from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { BvEvent } from '@/domain/models';
import {
  computeEventMetrics,
  evaluateEventEligibility,
} from '@/domain/eventEligibility';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

interface EventCardItemProps {
  event: BvEvent;
  onPressDetails: (event: BvEvent) => void;
  onPressQuickScan?: (event: BvEvent) => void;
}

export function EventCardItem({
  event,
  onPressDetails,
  onPressQuickScan,
}: EventCardItemProps) {
  const eligibility = evaluateEventEligibility(event);
  const metrics = computeEventMetrics(event);

  let shortDate = event.start_date;
  let formattedTime = '';
  try {
    const parsed = parseISO(event.start_date);
    shortDate = format(parsed, 'MMM d');
    formattedTime = format(parsed, 'h:mm a');
  } catch {
    // Keep raw fallback
  }

  const venueName =
    event.location?.name ||
    event.venue ||
    event.location?.city ||
    'Venue TBA';

  const subtitleText =
    event.description?.trim() ||
    `${venueName}${formattedTime ? ` • ${formattedTime}` : ''}`;

  const attendeeMetric =
    metrics.totalSold ??
    metrics.checkedInCount ??
    metrics.totalCapacity ??
    0;

  const formattedAttendeeCount = Number(attendeeMetric).toLocaleString();
  const imageUri = event.featured_image_url || event.banner_image_url;

  const handlePrimaryPillPress = () => {
    if (eligibility.canScan && onPressQuickScan) {
      onPressQuickScan(event);
    } else {
      onPressDetails(event);
    }
  };

  return (
    <Pressable
      onPress={() => onPressDetails(event)}
      style={({ pressed }) => [
        styles.card,
        pressed && styles.cardPressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Event ${event.title}, status ${eligibility.label}, at ${venueName}`}
    >
      {/* Top Rounded Squircle Hero Image with Warm Frosted Glass Pills */}
      <View style={styles.imageContainer}>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={styles.heroImage}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.heroImage, styles.placeholderHero]}>
            <Ionicons
              name="sparkles-outline"
              size={36}
              color="rgba(255, 255, 255, 0.65)"
            />
          </View>
        )}

        {/* Bottom-left warm frosted glass pills */}
        <View style={styles.imageBadgesRow}>
          <View style={styles.glassPill}>
            <Ionicons name="calendar-outline" size={14} color="#FFFFFF" />
            <View style={styles.pillDivider} />
            <Text style={styles.datePillText} numberOfLines={1}>
              {shortDate}
            </Text>
          </View>

          <View style={styles.glassPill}>
            <Text style={styles.countPillText} numberOfLines={1}>
              {formattedAttendeeCount}
            </Text>
            <Ionicons name="person-outline" size={14} color="#FFFFFF" />
          </View>
        </View>
      </View>

      {/* Card Content Area Blending with Frosted Espresso/Sandstone Theme */}
      <View style={styles.cardBody}>
        <Text style={styles.title} numberOfLines={2}>
          {event.title}
        </Text>

        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitleText}
        </Text>

        {/* Bottom Action Row: Soft Dark-Glass Capsule Pills + Circular ↗ Button */}
        <View style={styles.footerRow}>
          <View style={styles.leftPillsGroup}>
            <Pressable
              onPress={(e) => {
                e.stopPropagation();
                handlePrimaryPillPress();
              }}
              style={({ pressed }) => [
                styles.primaryPillButton,
                pressed && styles.primaryPillButtonPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                eligibility.canScan
                  ? `Scan tickets for ${event.title}`
                  : `View details for ${event.title}`
              }
            >
              <Text style={styles.primaryPillButtonText}>
                {eligibility.canScan ? 'Scan Tickets' : 'See Event'}
              </Text>
            </Pressable>

            <View style={styles.secondaryStatusPill}>
              <Text style={styles.secondaryStatusPillText}>
                {eligibility.label}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              onPressDetails(event);
            }}
            hitSlop={8}
            style={({ pressed }) => [
              styles.moreCircleButton,
              pressed && { opacity: 0.75 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`More details for ${event.title}`}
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
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 32,
    padding: 12,
    marginBottom: 16,
    overflow: 'hidden',
  },
  cardPressed: {
    transform: [{ scale: 0.99 }],
    opacity: 0.94,
  },
  imageContainer: {
    width: '100%',
    height: 186,
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: COLORS.surfaceLightGlass,
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  placeholderHero: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceLightGlass,
  },
  imageBadgesRow: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  glassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(24, 17, 12, 0.68)',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 6.5,
    gap: 6,
  },
  pillDivider: {
    width: 1,
    height: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    marginHorizontal: 1,
  },
  datePillText: {
    fontFamily: FONTS.light,
    fontSize: 12,
    color: '#FFFFFF',
    letterSpacing: 0.1,
  },
  countPillText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: '#FFFFFF',
    letterSpacing: 0.1,
  },
  cardBody: {
    paddingHorizontal: 10,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    fontFamily: FONTS.regular,
    fontSize: 21,
    lineHeight: 28,
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  subtitle: {
    fontFamily: FONTS.light,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255, 255, 255, 0.74)',
    marginTop: 4,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  leftPillsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryPillButton: {
    borderRadius: 999,
    backgroundColor: 'rgba(12, 8, 5, 0.44)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPillButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  primaryPillButtonText: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: '#FFFFFF',
    letterSpacing: 0.1,
  },
  secondaryStatusPill: {
    borderRadius: 999,
    backgroundColor: 'rgba(12, 8, 5, 0.34)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryStatusPillText: {
    fontFamily: FONTS.light,
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  moreCircleButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
