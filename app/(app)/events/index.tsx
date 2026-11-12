import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from 'date-fns';
import { BvEvent, EventLifecycleFilter } from '@/domain/models';
import { evaluateEventEligibility } from '@/domain/eventEligibility';
import { EventService } from '@/services/eventService';
import { useAuth } from '@/context/AuthContext';
import { useEventVerification } from '@/context/EventVerificationContext';
import { AmbientScreenBackground } from '@/components/AmbientScreenBackground';
import { ConnectionBanner } from '@/components/ConnectionBanner';
import { EventCardItem } from '@/components/EventCardItem';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

const PAGE_LIMIT = 12;
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toIsoDateString(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

/**
 * Required Screen 3: Events List
 * Ambient frosted-glass design with editorial date header, custom calendar date picker modal
 * (horizontal date strip and "All Dates" chip removed), search, status filters, and event cards.
 */
export default function EventsListScreen() {
  const { user } = useAuth();
  const { cacheEvents } = useEventVerification();
  const router = useRouter();

  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isDatePickerVisible, setIsDatePickerVisible] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => new Date());

  const [statusFilter, setStatusFilter] = useState<EventLifecycleFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [events, setEvents] = useState<BvEvent[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(calendarMonth);
    const monthEnd = endOfMonth(monthStart);
    const gridStart = startOfWeek(monthStart);
    const gridEnd = endOfWeek(monthEnd);
    return eachDayOfInterval({ start: gridStart, end: gridEnd });
  }, [calendarMonth]);

  const fetchEventsPage = useCallback(
    async (pageNum: number, mode: 'initial' | 'refresh' | 'more') => {
      if (!user) return;

      if (mode === 'initial') setIsLoading(true);
      if (mode === 'refresh') setIsRefreshing(true);
      if (mode === 'more') setIsLoadingMore(true);
      setErrorMessage(null);

      try {
        const now = new Date();
        const startDate = selectedDate
          ? toIsoDateString(selectedDate)
          : toIsoDateString(subDays(now, 30));
        const endDate = selectedDate
          ? toIsoDateString(selectedDate)
          : toIsoDateString(addDays(now, 90));

        const result = await EventService.getEvents({
          startDate,
          endDate,
          userType: user.userType || user.role,
          page: pageNum,
          limit: PAGE_LIMIT,
        });

        cacheEvents(result.events);

        setEvents((prev) => {
          if (pageNum === 1) return result.events;
          const map = new Map<number, BvEvent>();
          for (const e of prev) map.set(Number(e.id), e);
          for (const e of result.events) map.set(Number(e.id), e);
          return Array.from(map.values());
        });

        setPage(pageNum);
        setHasMore(result.hasMore);
      } catch (err: unknown) {
        const axiosLike = err as {
          code?: string;
          response?: { status?: number; data?: { message?: string } };
        };
        if (axiosLike?.code === 'ERR_NETWORK' || !axiosLike?.response) {
          setErrorMessage(
            'Unable to load events. Please check your internet connection and pull to refresh.'
          );
        } else {
          setErrorMessage(
            axiosLike?.response?.data?.message ||
              'Failed to load authorised events from the server.'
          );
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
        setIsLoadingMore(false);
      }
    },
    [cacheEvents, selectedDate, user]
  );

  useEffect(() => {
    fetchEventsPage(1, 'initial');
  }, [fetchEventsPage]);

  const filteredEvents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return events
      .filter((event) => {
        if (statusFilter !== 'all') {
          const eligibility = evaluateEventEligibility(event);
          if (eligibility.operationalState !== statusFilter) {
            return false;
          }
        }

        if (query) {
          const titleMatch = (event.title || '').toLowerCase().includes(query);
          const venueMatch = (
            event.location?.name ||
            event.venue ||
            event.location?.city ||
            ''
          )
            .toLowerCase()
            .includes(query);
          const categoryMatch = (event.category || '')
            .toLowerCase()
            .includes(query);
          return titleMatch || venueMatch || categoryMatch;
        }

        return true;
      })
      .sort(
        (a, b) =>
          new Date(a.start_date).getTime() - new Date(b.start_date).getTime()
      );
  }, [events, searchQuery, statusFilter]);

  const handleOpenDetails = (event: BvEvent) => {
    router.push(`/(app)/events/${event.id}`);
  };

  const handleQuickScan = (event: BvEvent) => {
    router.push(`/(app)/events/${event.id}/scan`);
  };

  const handleLoadMore = () => {
    if (!isLoadingMore && !isLoading && hasMore) {
      fetchEventsPage(page + 1, 'more');
    }
  };

  const filterTabs: Array<{ key: EventLifecycleFilter; label: string }> = [
    { key: 'all', label: 'All Events' },
    { key: 'ongoing', label: 'Ongoing' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'completed', label: 'Completed' },
  ];

  const activeDisplayDate = selectedDate || new Date();

  return (
    <AmbientScreenBackground>
      <SafeAreaView style={styles.safeArea}>
        <ConnectionBanner />

        {/* Minimal Top Header */}
        <View style={styles.header}>
          <View style={styles.logoCircle}>
            <Image
              source={require('../../../assets/images/logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>

          <Pressable
            onPress={() => router.push('/(app)/profile')}
            style={styles.avatarButton}
            accessibilityRole="button"
            accessibilityLabel="Open profile and settings"
          >
            <Ionicons name="person" size={20} color="#FFFFFF" />
          </Pressable>
        </View>

        {/* Editorial Date Heading + Custom Date Selector Trigger */}
        <View style={styles.editorialDateRow}>
          <Pressable
            onPress={() => {
              setCalendarMonth(selectedDate || new Date());
              setIsDatePickerVisible(true);
            }}
            style={styles.dateTitlePressable}
            accessibilityRole="button"
            accessibilityLabel="Select a custom date"
          >
            <Text style={styles.editorialDateText}>
              {format(activeDisplayDate, 'd MMMM')}
            </Text>
          </Pressable>

          <View style={styles.dateActionsRight}>
            {selectedDate !== null && (
              <Pressable
                onPress={() => setSelectedDate(null)}
                style={styles.clearDatePill}
                accessibilityRole="button"
                accessibilityLabel="Clear custom date filter"
              >
                <Ionicons name="close" size={15} color="#FFFFFF" />
              </Pressable>
            )}

            <Pressable
              onPress={() => {
                setCalendarMonth(selectedDate || new Date());
                setIsDatePickerVisible(true);
              }}
              style={styles.calendarTriggerBtn}
              accessibilityRole="button"
              accessibilityLabel="Open custom date picker"
            >
              <Ionicons name="calendar-outline" size={18} color="#FFFFFF" />
              <Text style={styles.calendarTriggerText}>
                {selectedDate
                  ? format(selectedDate, 'MMM d, yyyy')
                  : 'Custom Date'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Search & Status Filters */}
        <View style={styles.controlsSection}>
          <View style={styles.searchBar}>
            <Ionicons
              name="search-outline"
              size={19}
              color="rgba(255,255,255,0.8)"
            />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search events, venues, or categories…"
              placeholderTextColor="rgba(255,255,255,0.6)"
              style={styles.searchInput}
              returnKeyType="search"
              accessibilityLabel="Search events"
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => setSearchQuery('')}
                hitSlop={10}
                accessibilityLabel="Clear search"
              >
                <Ionicons
                  name="close-circle"
                  size={18}
                  color="rgba(255,255,255,0.7)"
                />
              </Pressable>
            )}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterTabsRow}
          >
            {filterTabs.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setStatusFilter(tab.key)}
                  style={[styles.filterTab, active && styles.filterTabActive]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[
                      styles.filterTabText,
                      active && styles.filterTabTextActive,
                    ]}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Events List Content */}
        {isLoading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.stateTitle}>Loading authorised events…</Text>
            <Text style={styles.stateSubtitle}>
              Syncing event permissions with BlacVolta
            </Text>
          </View>
        ) : errorMessage && events.length === 0 ? (
          <View style={styles.centerState}>
            <View style={styles.errorIconCircle}>
              <Ionicons
                name="alert-circle-outline"
                size={36}
                color={COLORS.dangerText}
              />
            </View>
            <Text style={styles.stateTitle}>Events Failed to Load</Text>
            <Text style={styles.stateSubtitle}>{errorMessage}</Text>
            <Pressable
              onPress={() => fetchEventsPage(1, 'initial')}
              style={styles.retryButton}
              accessibilityRole="button"
            >
              <Ionicons
                name="refresh"
                size={18}
                color={COLORS.brandPrimaryText}
              />
              <Text style={styles.retryButtonText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={filteredEvents}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => fetchEventsPage(1, 'refresh')}
                tintColor="#FFFFFF"
              />
            }
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.3}
            renderItem={({ item }) => (
              <EventCardItem
                event={item}
                onPressDetails={handleOpenDetails}
                onPressQuickScan={handleQuickScan}
              />
            )}
            ListEmptyComponent={
              <View style={styles.emptyCard}>
                <Ionicons
                  name="calendar-clear-outline"
                  size={40}
                  color="rgba(255,255,255,0.75)"
                />
                <Text style={styles.stateTitle}>No Matching Events Found</Text>
                <Text style={styles.stateSubtitle}>
                  {searchQuery ||
                  statusFilter !== 'all' ||
                  selectedDate !== null
                    ? 'No events match your current search or custom date selection.'
                    : 'There are currently no published events assigned to your account.'}
                </Text>
                {(searchQuery !== '' ||
                  statusFilter !== 'all' ||
                  selectedDate !== null) && (
                  <Pressable
                    onPress={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                      setSelectedDate(null);
                    }}
                    style={styles.resetFiltersBtn}
                    accessibilityRole="button"
                  >
                    <Text style={styles.resetFiltersText}>Reset Filters</Text>
                  </Pressable>
                )}
              </View>
            }
            ListFooterComponent={
              isLoadingMore ? (
                <View style={styles.footerLoader}>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                </View>
              ) : null
            }
          />
        )}

        {/* Custom Calendar Date Picker Modal */}
        <Modal
          visible={isDatePickerVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setIsDatePickerVisible(false)}
        >
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setIsDatePickerVisible(false)}
          >
            <Pressable
              style={styles.calendarModalCard}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={styles.calendarModalHeader}>
                <Text style={styles.calendarModalLabel}>SELECT CUSTOM DATE</Text>
                <Pressable
                  onPress={() => setIsDatePickerVisible(false)}
                  style={styles.calendarCloseBtn}
                >
                  <Ionicons name="close" size={18} color="#FFFFFF" />
                </Pressable>
              </View>

              <View style={styles.monthNavRow}>
                <Pressable
                  onPress={() =>
                    setCalendarMonth((prev) => subMonths(prev, 1))
                  }
                  style={styles.monthNavBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Previous month"
                >
                  <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
                </Pressable>

                <Text style={styles.monthTitleText}>
                  {format(calendarMonth, 'MMMM yyyy')}
                </Text>

                <Pressable
                  onPress={() =>
                    setCalendarMonth((prev) => addMonths(prev, 1))
                  }
                  style={styles.monthNavBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Next month"
                >
                  <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
                </Pressable>
              </View>

              <View style={styles.weekdaysRow}>
                {WEEKDAYS.map((day) => (
                  <Text key={day} style={styles.weekdayText}>
                    {day}
                  </Text>
                ))}
              </View>

              <View style={styles.daysGrid}>
                {calendarDays.map((day) => {
                  const inCurrentMonth = isSameMonth(day, calendarMonth);
                  const isSelected =
                    selectedDate !== null && isSameDay(day, selectedDate);
                  const isTodayDate = isToday(day);

                  return (
                    <Pressable
                      key={day.toISOString()}
                      onPress={() => {
                        setSelectedDate(day);
                        setIsDatePickerVisible(false);
                      }}
                      style={[
                        styles.dayCell,
                        isSelected && styles.dayCellSelected,
                        !isSelected && isTodayDate && styles.dayCellToday,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dayCellText,
                          !inCurrentMonth && styles.dayCellOutsideText,
                          isSelected && styles.dayCellSelectedText,
                        ]}
                      >
                        {format(day, 'd')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.calendarFooterRow}>
                <Pressable
                  onPress={() => {
                    const today = new Date();
                    setSelectedDate(today);
                    setCalendarMonth(today);
                    setIsDatePickerVisible(false);
                  }}
                  style={styles.todayQuickBtn}
                >
                  <Text style={styles.todayQuickBtnText}>Today</Text>
                </Pressable>

                {selectedDate !== null && (
                  <Pressable
                    onPress={() => {
                      setSelectedDate(null);
                      setIsDatePickerVisible(false);
                    }}
                    style={styles.clearQuickBtn}
                  >
                    <Text style={styles.clearQuickBtnText}>Clear Date</Text>
                  </Pressable>
                )}
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
    </AmbientScreenBackground>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 8,
    paddingBottom: 4,
  },
  logoCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 26,
    height: 26,
  },
  avatarButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorialDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingTop: 6,
    paddingBottom: 8,
    gap: 12,
  },
  dateTitlePressable: {
    flexShrink: 1,
  },
  editorialDateText: {
    fontFamily: FONTS.light,
    fontSize: 22,
    lineHeight: 46,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  dateActionsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearDatePill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.surfaceLightGlass,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  calendarTriggerText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: '#FFFFFF',
  },
  controlsSection: {
    paddingTop: 4,
    paddingBottom: 10,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surfacePillGlass,
    borderRadius: 26,
    marginHorizontal: 20,
    paddingHorizontal: 18,
    height: 52,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontFamily: FONTS.light,
    color: '#FFFFFF',
    fontSize: 14,
  },
  filterTabsRow: {
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 8,
  },
  filterTab: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: COLORS.surfacePillGlass,
  },
  filterTabActive: {
    backgroundColor: '#FFFFFF',
  },
  filterTabText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.88)',
  },
  filterTabTextActive: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 36,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.dangerBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  stateTitle: {
    fontFamily: FONTS.regular,
    fontSize: 19,
    color: '#FFFFFF',
    marginTop: 12,
    textAlign: 'center',
  },
  stateSubtitle: {
    fontFamily: FONTS.light,
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.78)',
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 999,
    marginTop: 20,
  },
  retryButtonText: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
    fontSize: 14,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 32,
    padding: 32,
    alignItems: 'center',
    marginTop: 16,
  },
  resetFiltersBtn: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
  },
  resetFiltersText: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
    fontSize: 13,
  },
  footerLoader: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 8, 6, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  calendarModalCard: {
    width: '100%',
    maxWidth: 370,
    borderRadius: 34,
    backgroundColor: 'rgba(28, 20, 15, 0.94)',
    padding: 22,
    gap: 14,
  },
  calendarModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calendarModalLabel: {
    fontFamily: FONTS.regular,
    fontSize: 11,
    letterSpacing: 1.2,
    color: 'rgba(255, 255, 255, 0.75)',
  },
  calendarCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  monthNavBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitleText: {
    fontFamily: FONTS.regular,
    fontSize: 18,
    color: '#FFFFFF',
  },
  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  weekdayText: {
    width: 40,
    textAlign: 'center',
    fontFamily: FONTS.light,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
    rowGap: 6,
  },
  dayCell: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellSelected: {
    backgroundColor: '#FFFFFF',
  },
  dayCellToday: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  dayCellText: {
    fontFamily: FONTS.regular,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  dayCellOutsideText: {
    color: 'rgba(255, 255, 255, 0.28)',
  },
  dayCellSelectedText: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
  },
  calendarFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    gap: 10,
  },
  todayQuickBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayQuickBtnText: {
    fontFamily: FONTS.regular,
    fontSize: 13,
    color: '#FFFFFF',
  },
  clearQuickBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearQuickBtnText: {
    fontFamily: FONTS.light,
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.8)',
  },
});
