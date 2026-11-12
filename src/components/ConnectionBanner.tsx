import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

/**
 * Persistent connection indicator when connectivity is unavailable or unstable (Section 8).
 */
export function ConnectionBanner() {
  const { isOffline } = useNetworkStatus();

  if (!isOffline) {
    return null;
  }

  return (
    <View
      style={styles.banner}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Ionicons name="cloud-offline" size={18} color="#09090B" />
      <Text style={styles.text}>
        Offline Mode: Live server connection required to verify tickets. Do not admit unverified tickets.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: COLORS.warningSolid,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  text: {
    flex: 1,
    fontFamily: FONTS.medium,
    color: '#09090B',
    fontSize: 12.5,
    lineHeight: 18,
  },
});

