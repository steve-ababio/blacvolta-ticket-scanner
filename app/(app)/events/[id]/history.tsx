import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { format, parseISO } from 'date-fns';
import { useEventVerification } from '@/context/EventVerificationContext';
import { AmbientScreenBackground } from '@/components/AmbientScreenBackground';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { VerificationOutcomeVisualConfig } from '@/components/StatusBadge';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

type HistoryFilter = 'all' | 'accepted' | 'rejected';

/**
 * Required Screen 8: Verification History
 * Ambient frosted-glass squircle layout with search, outcome filter pills, and masked audit records.
 */
export default function VerificationHistoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const eventId = Number(id);
  const router = useRouter();

  const { getEventById, history } = useEventVerification();
  const event = getEventById(eventId);
  const coverImage = event?.featured_image_url || event?.banner_image_url;

  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const scopedHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return history
      .filter((item) => Number(item.eventId) === eventId)
      .filter((item) => {
        if (filter === 'accepted') return item.status === 'ACCEPTED';
        if (filter === 'rejected') return item.status !== 'ACCEPTED';
        return true;
      })
      .filter((item) => {
        if (!q) return true;
        return (
          item.maskedTicketReference.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q) ||
          (item.ticketTierName || '').toLowerCase().includes(q)
        );
      });
  }, [eventId, filter, history, searchQuery]);

  return (
    <AmbientScreenBackground imageUri={coverImage}>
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

        <View style={styles.filterHeader}>
          <Text style={styles.heroTitle}>History</Text>
          <Text style={styles.eventSubtitle} numberOfLines={1}>
            {event?.title || `Event #${eventId}`}
          </Text>

          <View style={styles.searchBox}>
            <Ionicons
              name="search-outline"
              size={18}
              color="rgba(255,255,255,0.8)"
            />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search ticket reference or status…"
              placeholderTextColor="rgba(255,255,255,0.55)"
              style={styles.searchInput}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')}>
                <Ionicons
                  name="close-circle"
                  size={18}
                  color="rgba(255,255,255,0.75)"
                />
              </Pressable>
            )}
          </View>

          <View style={styles.tabsRow}>
            {(
              [
                { key: 'all', label: 'All Scans' },
                { key: 'accepted', label: 'Accepted' },
                { key: 'rejected', label: 'Rejected' },
              ] as const
            ).map((tab) => {
              const active = filter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setFilter(tab.key)}
                  style={[styles.tabPill, active && styles.tabPillActive]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[
                      styles.tabPillText,
                      active && styles.tabPillTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <FlatList
          data={scopedHistory}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => {
            const visual = VerificationOutcomeVisualConfig(item.status);
            let timeStr = item.verifiedAt;
            try {
              timeStr = format(parseISO(item.verifiedAt), 'h:mm:ss a • MMM d');
            } catch {
              // Keep raw
            }
            return (
              <View style={styles.historyCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.statusRow}>
                    <Ionicons
                      name={visual.icon}
                      size={20}
                      color={visual.textColor}
                    />
                    <Text
                      style={[styles.statusTitle, { color: visual.textColor }]}
                    >
                      {item.title}
                    </Text>
                  </View>
                  <Text style={styles.timeText}>{timeStr}</Text>
                </View>

                <Text style={styles.messageText}>{item.message}</Text>

                <View style={styles.cardFooter}>
                  <Text style={styles.refBadge}>
                    Ref: {item.maskedTicketReference}
                  </Text>
                  <Text style={styles.sourceBadge}>
                    {item.source === 'QR_SCAN' ? 'QR Scan' : 'Manual Code'} •{' '}
                    {item.staffName}
                  </Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons
                name="document-text-outline"
                size={40}
                color="rgba(255,255,255,0.7)"
              />
              <Text style={styles.emptyTitle}>No Verification Records</Text>
              <Text style={styles.emptySubtitle}>
                Tickets verified during this session for this event will appear
                here with masked references.
              </Text>
            </View>
          }
        />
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
  filterHeader: {
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 10,
  },
  heroTitle: {
    fontFamily: FONTS.light,
    fontSize: 38,
    lineHeight: 46,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  eventSubtitle: {
    fontFamily: FONTS.light,
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.8)',
    marginTop: -4,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfacePillGlass,
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 50,
    gap: 8,
    marginTop: 4,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.light,
    color: '#FFFFFF',
    fontSize: 14,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  tabPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surfacePillGlass,
  },
  tabPillActive: {
    backgroundColor: '#FFFFFF',
  },
  tabPillText: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.88)',
  },
  tabPillTextActive: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 36,
    gap: 12,
  },
  historyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 28,
    padding: 20,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusTitle: {
    fontFamily: FONTS.medium,
    fontSize: 15,
  },
  timeText: {
    fontFamily: FONTS.light,
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
  },
  messageText: {
    fontFamily: FONTS.light,
    fontSize: 13,
    color: 'rgba(255,255,255,0.82)',
    lineHeight: 19,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 2,
  },
  refBadge: {
    fontFamily: FONTS.medium,
    fontSize: 13,
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  sourceBadge: {
    fontFamily: FONTS.light,
    fontSize: 12,
    color: 'rgba(255,255,255,0.75)',
  },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 36,
    marginTop: 12,
  },
  emptyTitle: {
    fontFamily: FONTS.regular,
    fontSize: 18,
    color: '#FFFFFF',
    marginTop: 12,
  },
  emptySubtitle: {
    fontFamily: FONTS.light,
    fontSize: 13,
    color: 'rgba(255,255,255,0.78)',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
});
