import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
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
  endOfDay,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfDay,
  startOfMonth,
  startOfWeek,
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
import { EventsLoadingIndicator } from '@/components/EventsLoadingIndicator';
import { AnimatedFilterTabs } from '@/components/AnimatedFilterTabs';
import { COLORS } from '@/theme/colors';
import { FONTS } from '@/theme/typography';

const PAGE_LIMIT = 12;
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function toIsoDateString(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

function doesEventHappenOnDate(event: BvEvent, targetDate: Date): boolean {
  const startRaw = new Date(event.start_date);
  if (Number.isNaN(startRaw.getTime())) {
    return false;
  }

  if (isSameDay(startRaw, targetDate)) {
    return true;
  }

  const endRaw = event.end_date ? new Date(event.end_date) : startRaw;
  const validEnd = Number.isNaN(endRaw.getTime()) ? startRaw : endRaw;

  const targetDayStart = startOfDay(targetDate).getTime();
  const targetDayEnd = endOfDay(targetDate).getTime();
  const eventDayStart = startOfDay(startRaw).getTime();
  const eventDayEnd = endOfDay(validEnd).getTime();

  return eventDayStart <= targetDayEnd && eventDayEnd >= targetDayStart;
}

interface AnimatedDayCardProps {
  date: Date;
  isSelected: boolean;
  isTodayDate: boolean;
  onSelect: (date: Date) => void;
}

const AnimatedDayCard: React.FC<AnimatedDayCardProps> = ({
  date,
  isSelected,
  isTodayDate,
  onSelect,
}) => {
  const scaleAnim = useRef(new Animated.Value(isSelected ? 1.04 : 1)).current;
  const pressAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: isSelected ? 1.04 : 1,
      useNativeDriver: true,
      friction: 7,
      tension: 60,
    }).start();
  }, [isSelected, scaleAnim]);

  const handlePressIn = () => {
    Animated.timing(pressAnim, {
      toValue: 0.94,
      duration: 120,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressAnim, {
      toValue: 1,
      useNativeDriver: true,
      friction: 6,
    }).start();
  };

  return (
    <Animated.View
      style={[
        styles.animatedCardWrapper,
        {
          transform: [{ scale: Animated.multiply(scaleAnim, pressAnim) }],
        },
      ]}
    >
      <Pressable
        onPress={() => onSelect(date)}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.dayStripCard,
          isSelected && styles.dayStripCardSelected,
          !isSelected && isTodayDate && styles.dayStripCardToday,
        ]}
        accessibilityRole="button"
        accessibilityLabel={format(date, 'EEEE, MMMM d, yyyy')}
        accessibilityState={{ selected: isSelected }}
      >
        <Text
          style={[
            styles.dayStripWeekday,
            isSelected && styles.dayStripWeekdaySelected,
          ]}
        >
          {format(date, 'EEE').toUpperCase()}
        </Text>
        <Text
          style={[
            styles.dayStripDateNum,
            isSelected && styles.dayStripDateNumSelected,
          ]}
        >
          {format(date, 'd')}
        </Text>
        <View
          style={[
            styles.dayStripIndicator,
            isSelected
              ? styles.dayStripIndicatorSelected
              : isTodayDate
              ? styles.dayStripIndicatorToday
              : styles.dayStripIndicatorEmpty,
          ]}
        />
      </Pressable>
    </Animated.View>
  );
};


/**
 * Required Screen 3: Events List
 * Ambient frosted-glass design with editorial date header, custom calendar date picker modal
 * (horizontal date strip and "All Dates" chip removed), search, status filters, and event cards.
 */
export default function EventsListScreen() {
  const { user } = useAuth();
  const { cacheEvents } = useEventVerification();
  const router = useRouter();

  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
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

  const selectedYear = selectedDate.getFullYear();
  const selectedMonth = selectedDate.getMonth();
  const stripDays = useMemo(() => {
    const monthStart = startOfMonth(selectedDate);
    const monthEnd = endOfMonth(monthStart);
    return eachDayOfInterval({ start: monthStart, end: monthEnd });
  }, [selectedYear, selectedMonth]);

  const dayCardsScrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  // Auto-scroll day cards strip so the selected day is visible in viewport
  useEffect(() => {
    const dayIndex = selectedDate.getDate() - 1; // 0-indexed day of the month
    if (dayIndex >= 0) {
      // 60 card width + 10 gap = 70px per day card
      const targetOffset = Math.max(0, dayIndex * 70 - 100);
      const timer = setTimeout(() => {
        dayCardsScrollRef.current?.scrollTo({ x: targetOffset, animated: true });
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [selectedDate]);

  const fetchEventsPage = useCallback(
    async (pageNum: number, mode: 'initial' | 'refresh' | 'more') => {
      if (!user) return;

      if (mode === 'initial') {
        setIsLoading(true);
        setEvents([]);
      }
      if (mode === 'refresh') setIsRefreshing(true);
      if (mode === 'more') setIsLoadingMore(true);
      setErrorMessage(null);

      try {
        const dateStr = toIsoDateString(selectedDate);

        const result = await EventService.getEvents({
          startDate: dateStr,
          endDate: dateStr,
          userType: user.userType || user.role,
          role: user.role,
          page: pageNum,
          limit: PAGE_LIMIT,
        });

        const dateScopedEvents = result.events.filter((ev) =>
          doesEventHappenOnDate(ev, selectedDate)
        );

        cacheEvents(dateScopedEvents);

        setEvents((prev) => {
          if (pageNum === 1) return dateScopedEvents;
          const map = new Map<number, BvEvent>();
          for (const e of prev) map.set(Number(e.id), e);
          for (const e of dateScopedEvents) map.set(Number(e.id), e);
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
        if (!doesEventHappenOnDate(event, selectedDate)) {
          return false;
        }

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
  }, [events, searchQuery, selectedDate, statusFilter]);

  const handleMonthChange = (direction: -1 | 1) => {
    const newDate =
      direction === 1
        ? addMonths(selectedDate, 1)
        : subMonths(selectedDate, 1);
    setSelectedDate(newDate);
    setCalendarMonth(newDate);
  };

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

  const activeDisplayDate = selectedDate;

  return (
    <AmbientScreenBackground>
      <SafeAreaView style={styles.safeArea}>
        <ConnectionBanner />

        {/* Minimal Top Header */}
        <View style={styles.header}>
          <View style={styles.logoCircle}>
            <Image
              source={require('@assets/images/logo.png')}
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

        {/* Editorial Date Heading + Month Chevrons + Custom Date Selector Trigger */}
        <View style={styles.editorialDateRow}>
          <Pressable
            onPress={() => {
              setCalendarMonth(selectedDate);
              setIsDatePickerVisible(true);
            }}
            style={styles.dateTitlePressable}
            accessibilityRole="button"
            accessibilityLabel="Select a custom date"
          >
            <Text style={styles.editorialDateText} numberOfLines={1}>
              {format(activeDisplayDate, 'd MMMM')}
            </Text>
          </Pressable>

          {/* Month Navigation Chevrons */}
          <View style={styles.monthNavContainer}>
            <Pressable
              onPress={() => handleMonthChange(-1)}
              style={({ pressed }) => [
                styles.monthNavButton,
                pressed && styles.monthNavButtonPressed,
              ]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Previous month"
            >
              <Ionicons name="chevron-back" size={16} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={() => handleMonthChange(1)}
              style={({ pressed }) => [
                styles.monthNavButton,
                pressed && styles.monthNavButtonPressed,
              ]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Next month"
            >
              <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
            </Pressable>
          </View>

          <View style={styles.dateActionsRight}>
            <Pressable
              onPress={() => {
                setCalendarMonth(selectedDate);
                setIsDatePickerVisible(true);
              }}
              style={styles.calendarTriggerBtn}
              accessibilityRole="button"
              accessibilityLabel="Open custom date picker"
            >
              <Ionicons name="calendar-outline" size={15} color="#FFFFFF" />
              <Text style={styles.calendarTriggerText}>
                {format(selectedDate, 'MMM d, yyyy')}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Animated Horizontal Day Cards Strip */}
        <View style={styles.dayCardsSection}>
          <ScrollView
            ref={dayCardsScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.dayCardsScrollView}
            contentContainerStyle={styles.dayCardsRow}
          >
            {stripDays.map((day) => {
              const isSelected = isSameDay(day, selectedDate);
              const isTodayDate = isToday(day);
              return (
                <AnimatedDayCard
                  key={day.toISOString()}
                  date={day}
                  isSelected={isSelected}
                  isTodayDate={isTodayDate}
                  onSelect={(d) => {
                    setSelectedDate(d);
                    setCalendarMonth(d);
                  }}
                />
              );
            })}
          </ScrollView>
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
            <AnimatedFilterTabs
              tabs={filterTabs}
              activeKey={statusFilter}
              onSelect={setStatusFilter}
            />
          </ScrollView>
        </View>

        {/* Events List Content */}
        {isLoading ? (
          <EventsLoadingIndicator />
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
                  {`No ${
                    statusFilter === 'all' ? '' : `${statusFilter} `
                  }events scheduled on ${format(selectedDate, 'MMMM d, yyyy')}.`}
                </Text>
                {(searchQuery !== '' || statusFilter !== 'all') && (
                  <Pressable
                    onPress={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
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
              isLoadingMore ? <EventsLoadingIndicator compact /> : undefined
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
                  <View key={day} style={styles.weekdayCol}>
                    <Text style={styles.weekdayText}>{day}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.daysGrid}>
                {calendarDays.map((day) => {
                  const inCurrentMonth = isSameMonth(day, calendarMonth);
                  const isSelected = isSameDay(day, selectedDate);
                  const isTodayDate = isToday(day);

                  return (
                    <View key={day.toISOString()} style={styles.dayCellWrapper}>
                      <Pressable
                        onPress={() => {
                          setSelectedDate(day);
                          setIsDatePickerVisible(false);
                        }}
                        style={[
                          styles.dayCell,
                          isSelected && styles.dayCellSelected,
                          !isSelected && isTodayDate && styles.dayCellToday,
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={format(day, 'MMMM d, yyyy')}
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
                    </View>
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
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 6,
    gap: 8,
  },
  dateTitlePressable: {
    flexShrink: 1,
  },
  editorialDateText: {
    fontFamily: FONTS.light,
    fontSize: 22,
    lineHeight: 30,
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  monthNavContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 20,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  monthNavButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthNavButtonPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    transform: [{ scale: 0.94 }],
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
    gap: 6,
    backgroundColor: COLORS.surfaceLightGlass,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  calendarTriggerText: {
    fontFamily: FONTS.regular,
    fontSize: 12,
    color: '#FFFFFF',
  },
  dayCardsSection: {
    paddingTop: 2,
    paddingBottom: 6,
  },
  dayCardsScrollView: {
    overflow: 'visible',
  },
  dayCardsRow: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 10,
    alignItems: 'center',
  },
  animatedCardWrapper: {
    paddingVertical: 4,
  },
  dayStripCard: {
    width: 60,
    height: 82,
    borderRadius: 22,
    backgroundColor: COLORS.surfaceLightGlass,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 2,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  dayStripCardSelected: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 4,
  },
  dayStripCardToday: {
    borderColor: 'rgba(255, 255, 255, 0.45)',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  dayStripWeekday: {
    fontFamily: FONTS.regular,
    fontSize: 10.5,
    letterSpacing: 0.6,
    color: 'rgba(255, 255, 255, 0.72)',
    includeFontPadding: false,
  },
  dayStripWeekdaySelected: {
    fontFamily: FONTS.medium,
    color: '#140E0A',
  },
  dayStripDateNum: {
    fontFamily: FONTS.regular,
    fontSize: 20,
    color: '#FFFFFF',
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  dayStripDateNumSelected: {
    fontFamily: FONTS.semiBold,
    color: '#140E0A',
  },
  dayStripIndicator: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 2,
  },
  dayStripIndicatorSelected: {
    backgroundColor: '#140E0A',
  },
  dayStripIndicatorToday: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  dayStripIndicatorEmpty: {
    backgroundColor: 'transparent',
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
    alignItems: 'center',
    marginBottom: 4,
  },
  weekdayCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayText: {
    textAlign: 'center',
    fontFamily: FONTS.light,
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 8,
  },
  dayCellWrapper: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCell: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCellSelected: {
    backgroundColor: '#FFFFFF',
  },
  dayCellToday: {
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  dayCellText: {
    fontFamily: FONTS.medium,
    fontSize: 14,
    color: '#FFFFFF',
  },
  dayCellOutsideText: {
    fontFamily: FONTS.light,
    color: 'rgba(255, 255, 255, 0.28)',
  },
  dayCellSelectedText: {
    fontFamily: FONTS.semiBold,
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
