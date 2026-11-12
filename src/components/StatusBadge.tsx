import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { EventOperationalState, VerificationOutcomeStatus } from '@/domain/models';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

export function EventStatusBadge({
  state,
  label,
}: {
  state: EventOperationalState;
  label: string;
}) {
  const config: Record<
    EventOperationalState,
    {
      bg: string;
      border: string;
      color: string;
      icon: keyof typeof Ionicons.glyphMap;
    }
  > = {
    ongoing: {
      bg: COLORS.acceptedBg,
      border: COLORS.acceptedBorder,
      color: COLORS.acceptedText,
      icon: 'radio-button-on',
    },
    upcoming: {
      bg: COLORS.warningBg,
      border: COLORS.warningBorder,
      color: COLORS.warningText,
      icon: 'time-outline',
    },
    completed: {
      bg: COLORS.neutralBg,
      border: COLORS.neutralBorder,
      color: COLORS.neutralText,
      icon: 'checkmark-done-outline',
    },
    cancelled: {
      bg: COLORS.dangerBg,
      border: COLORS.dangerBorder,
      color: COLORS.dangerText,
      icon: 'close-circle-outline',
    },
    paused: {
      bg: COLORS.warningBg,
      border: COLORS.warningBorder,
      color: COLORS.warningText,
      icon: 'pause-circle-outline',
    },
  };

  const theme = config[state] || config.upcoming;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: theme.bg },
      ]}
      accessible
      accessibilityLabel={`Event status: ${label}`}
    >
      <Ionicons name={theme.icon} size={14} color={theme.color} />
      <Text style={[styles.badgeText, { color: theme.color }]}>{label}</Text>
    </View>
  );
}

export function VerificationOutcomeVisualConfig(status: VerificationOutcomeStatus): {
  bg: string;
  border: string;
  textColor: string;
  solidColor: string;
  icon: keyof typeof Ionicons.glyphMap;
  badgeLabel: string;
} {
  switch (status) {
    case 'ACCEPTED':
      return {
        bg: COLORS.acceptedBg,
        border: COLORS.acceptedBorder,
        textColor: COLORS.acceptedText,
        solidColor: COLORS.acceptedSolid,
        icon: 'checkmark-circle',
        badgeLabel: 'VALID • ADMITTED',
      };
    case 'ALREADY_USED':
      return {
        bg: COLORS.warningBg,
        border: COLORS.warningBorder,
        textColor: COLORS.warningText,
        solidColor: COLORS.warningSolid,
        icon: 'alert-circle',
        badgeLabel: 'ALREADY USED • DO NOT ADMIT',
      };
    case 'EXPIRED':
      return {
        bg: COLORS.warningBg,
        border: COLORS.warningBorder,
        textColor: COLORS.warningText,
        solidColor: COLORS.warningSolid,
        icon: 'time',
        badgeLabel: 'EXPIRED • DO NOT ADMIT',
      };
    case 'WRONG_EVENT':
      return {
        bg: COLORS.dangerBg,
        border: COLORS.dangerBorder,
        textColor: COLORS.dangerText,
        solidColor: COLORS.dangerSolid,
        icon: 'calendar-clear',
        badgeLabel: 'WRONG EVENT • DO NOT ADMIT',
      };
    case 'CANCELLED_REFUNDED':
      return {
        bg: COLORS.dangerBg,
        border: COLORS.dangerBorder,
        textColor: COLORS.dangerText,
        solidColor: COLORS.dangerSolid,
        icon: 'ban',
        badgeLabel: 'CANCELLED / REFUNDED',
      };
    case 'EVENT_NOT_ACTIVE':
      return {
        bg: COLORS.neutralBg,
        border: COLORS.neutralBorder,
        textColor: COLORS.neutralText,
        solidColor: COLORS.neutralSolid,
        icon: 'pause-circle',
        badgeLabel: 'EVENT NOT ACTIVE',
      };
    case 'NETWORK_ERROR':
      return {
        bg: COLORS.warningBg,
        border: COLORS.warningBorder,
        textColor: COLORS.warningText,
        solidColor: COLORS.warningSolid,
        icon: 'cloud-offline',
        badgeLabel: 'UNCONFIRMED • DO NOT ADMIT YET',
      };
    case 'INVALID':
    default:
      return {
        bg: COLORS.dangerBg,
        border: COLORS.dangerBorder,
        textColor: COLORS.dangerText,
        solidColor: COLORS.dangerSolid,
        icon: 'close-circle',
        badgeLabel: 'INVALID TICKET • DO NOT ADMIT',
      };
  }
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontFamily: FONTS.semiBold,
    fontSize: 12,
    letterSpacing: 0.3,
  },
});

