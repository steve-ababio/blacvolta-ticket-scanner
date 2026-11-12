import React from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { AmbientScreenBackground } from '@/components/AmbientScreenBackground';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { ENV } from '@/config/env';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

/**
 * Required Screen 9: Profile / Settings
 * Ambient frosted-glass squircle layout showing operator identity, role, app version,
 * environment, support links, and sign out.
 */
export default function ProfileSettingsScreen() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleSignOut = async () => {
    await logout();
    router.replace('/login');
  };

  const handleContactSupport = () => {
    Linking.openURL(
      `mailto:${ENV.supportEmail}?subject=BlacVolta%20Check-In%20App%20Support`
    ).catch(() => {});
  };

  return (
    <AmbientScreenBackground>
      <SafeAreaView style={styles.safeArea}>
        <ConnectionBanner />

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
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.heroTitle}>Profile</Text>

          {/* 2-Column Bento Identity Summary */}
          <View style={styles.bentoRow}>
            <View style={styles.bentoGlassCard}>
              <Text style={styles.bentoLabel}>USER TYPE</Text>
              <Text style={styles.bentoValue}>
                {(user?.userType || user?.role || 'Merchant').toUpperCase()}
              </Text>
            </View>

            <View style={styles.bentoGlassCard}>
              <Text style={styles.bentoLabel}>STATUS</Text>
              <Text style={[styles.bentoValue, { color: COLORS.acceptedText }]}>
                {(user?.status || 'Active').toUpperCase()}
              </Text>
            </View>
          </View>

          {/* Operator Identity Glass Card */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>SIGNED-IN OPERATOR</Text>
            <View style={styles.avatarRow}>
              <View style={styles.avatarCircle}>
                <Ionicons name="person" size={28} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.userName}>
                  {user?.firstName} {user?.lastName}
                </Text>
                <Text style={styles.userEmail}>
                  {user?.email || user?.username || 'Authorised Operator'}
                </Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Organisation</Text>
              <Text style={styles.infoValue}>
                {user?.merchantName || 'BlacVolta Merchant'}
              </Text>
            </View>
          </View>

          {/* System & Environment Info */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>APPLICATION & SECURITY</Text>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>App Version</Text>
              <Text style={styles.infoValue}>v{ENV.appVersion}</Text>
            </View>

            {/* <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Environment</Text>
              <Text style={styles.infoValue}>{ENV.appEnv.toUpperCase()}</Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Verification Authority</Text>
              <Text style={styles.infoValue} numberOfLines={1}>
                {ENV.apiBaseUrl}
              </Text>
            </View> */}

            {/* <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Offline Policy</Text>
              <Text style={styles.infoValue}>Live Server Confirmation</Text>
            </View> */}
          </View>

          {/* Help & Support */}
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>HELP & ORGANISER SUPPORT</Text>

            <Pressable
              onPress={handleContactSupport}
              style={styles.supportRow}
              accessibilityRole="link"
            >
              <Ionicons name="mail-outline" size={20} color="#FFFFFF" />
              <View style={{ flex: 1 }}>
                <Text style={styles.supportTitle}>Email BlacVolta Support</Text>
                <Text style={styles.supportSub}>{ENV.supportEmail}</Text>
              </View>
              <Ionicons
                name="arrow-up-outline"
                size={18}
                color="#FFFFFF"
                style={{ transform: [{ rotate: '45deg' }] }}
              />
            </Pressable>

            <Pressable
              onPress={() => Linking.openURL(ENV.supportUrl).catch(() => {})}
              style={styles.supportRow}
              accessibilityRole="link"
            >
              <Ionicons name="help-buoy-outline" size={20} color="#FFFFFF" />
              <View style={{ flex: 1 }}>
                <Text style={styles.supportTitle}>Help Centre & Portal</Text>
                <Text style={styles.supportSub}>{ENV.supportUrl}</Text>
              </View>
              <Ionicons
                name="arrow-up-outline"
                size={18}
                color="#FFFFFF"
                style={{ transform: [{ rotate: '45deg' }] }}
              />
            </Pressable>
          </View>

          {/* Sign Out Pill */}
          <Pressable
            onPress={handleSignOut}
            style={({ pressed }) => [
              styles.signOutButton,
              pressed && { opacity: 0.88 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Sign out of account"
          >
            <Ionicons
              name="log-out-outline"
              size={20}
              color={COLORS.dangerText}
            />
            <Text style={styles.signOutText}>
              Sign Out & Clear Device Session
            </Text>
          </Pressable>
        </ScrollView>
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
    paddingTop: 6,
    paddingBottom: 40,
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
  bentoRow: {
    flexDirection: 'row',
    gap: 14,
  },
  bentoGlassCard: {
    flex: 1,
    height: 122,
    borderRadius: 28,
    backgroundColor: COLORS.surfaceLightGlass,
    padding: 18,
    justifyContent: 'space-between',
  },
  bentoLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  bentoValue: {
    fontFamily: FONTS.light,
    fontSize: 22,
    color: '#FFFFFF',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 32,
    padding: 22,
    gap: 12,
  },
  sectionLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(255, 255, 255, 0.75)',
    marginBottom: 2,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 4,
  },
  avatarCircle: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  userName: {
    fontFamily: FONTS.regular,
    fontSize: 21,
    color: '#FFFFFF',
  },
  userEmail: {
    fontFamily: FONTS.light,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.78)',
    marginTop: 2,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 12,
  },
  infoLabel: {
    fontFamily: FONTS.light,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.78)',
  },
  infoValue: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: '#FFFFFF',
    flex: 1,
    textAlign: 'right',
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    padding: 15,
    borderRadius: 20,
  },
  supportTitle: {
    fontFamily: FONTS.regular,
    fontSize: 14,
    color: '#FFFFFF',
  },
  supportSub: {
    fontFamily: FONTS.light,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.75)',
    marginTop: 2,
  },
  signOutButton: {
    height: 58,
    borderRadius: 999,
    backgroundColor: COLORS.dangerBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 4,
  },
  signOutText: {
    fontFamily: FONTS.medium,
    color: COLORS.dangerText,
    fontSize: 14.5,
  },
});
