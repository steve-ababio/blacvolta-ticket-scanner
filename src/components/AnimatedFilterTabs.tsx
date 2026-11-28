import React, { useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { FONTS } from '@/theme/typography';

export interface FilterTab<K extends string = string> {
  key: K;
  label: string;
}

interface AnimatedFilterTabsProps<K extends string = string> {
  tabs: ReadonlyArray<FilterTab<K>>;
  activeKey: K;
  onSelect: (key: K) => void;
}

const DURATION = 220;
const easing = Easing.out(Easing.cubic);

/**
 * Horizontal filter tab strip.
 * - White sliding pill springs behind the active tab.
 * - Per-tab text color cross-fades between active (#140E0A) and inactive (rgba white).
 */
export function AnimatedFilterTabs<K extends string = string>({
  tabs,
  activeKey,
  onSelect,
}: AnimatedFilterTabsProps<K>) {
  // Layout of each tab: { x, width }
  const tabLayouts = useRef<Record<number, { x: number; width: number }>>({});
  const measuredCount = useRef(0);

  // Sliding pill position + size
  const pillX = useRef(new Animated.Value(-999)).current;
  const pillW = useRef(new Animated.Value(0)).current;

  // Per-tab activity progress: 1 = active, 0 = inactive
  const activityAnims = useRef(
    tabs.map((_, i) => new Animated.Value(i === 0 ? 1 : 0))
  ).current;

  const activeIndex = tabs.findIndex((t) => t.key === activeKey);

  // Animate pill + text cross-fade whenever activeKey changes
  useEffect(() => {
    const layout = tabLayouts.current[activeIndex];

    // Pill slide
    if (layout) {
      Animated.parallel([
        Animated.timing(pillX, {
          toValue: layout.x,
          duration: DURATION,
          easing,
          useNativeDriver: false,
        }),
        Animated.timing(pillW, {
          toValue: layout.width,
          duration: DURATION,
          easing,
          useNativeDriver: false,
        }),
      ]).start();
    }

    // Text cross-fade
    Animated.parallel(
      tabs.map((_, i) =>
        Animated.timing(activityAnims[i], {
          toValue: i === activeIndex ? 1 : 0,
          duration: DURATION,
          easing,
          useNativeDriver: false,
        })
      )
    ).start();
  }, [activeIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLayout = useCallback(
    (index: number, e: LayoutChangeEvent) => {
      const { x, width } = e.nativeEvent.layout;
      tabLayouts.current[index] = { x, width };
      measuredCount.current += 1;

      // Once every tab is measured, snap pill to initial position (no animation)
      if (measuredCount.current === tabs.length) {
        const active = tabLayouts.current[activeIndex];
        if (active) {
          pillX.setValue(active.x);
          pillW.setValue(active.width);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tabs.length]
  );

  return (
    <View style={styles.container}>
      {/* Sliding background pill */}
      <Animated.View
        style={[
          styles.slidingPill,
          { left: pillX, width: pillW },
        ]}
      />

      {tabs.map((tab, index) => {
        const anim = activityAnims[index];
        // Interpolate text color: inactive → active
        const color = anim.interpolate({
          inputRange: [0, 1],
          outputRange: ['rgba(255,255,255,0.88)', '#140E0A'],
        });
        const fontWeight = anim.interpolate({
          inputRange: [0, 1],
          outputRange: ['400', '500'],
        });

        return (
          <Pressable
            key={tab.key}
            onPress={() => onSelect(tab.key)}
            onLayout={(e) => handleLayout(index, e)}
            style={styles.tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab.key === activeKey }}
          >
            <Animated.Text style={[styles.tabText, { color, fontWeight }]}>
              {tab.label}
            </Animated.Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 4,
  },
  slidingPill: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 3,
  },
  tab: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
  },
  tabText: {
    fontFamily: FONTS.regular,
    fontSize: 12.5,
  },
});
