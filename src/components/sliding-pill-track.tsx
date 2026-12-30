import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type AccessibilityRole } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { innerRadius, useResolvedTheme } from '@/theme';
import { SPRING_PILL } from '@/theme/motion';

const PADDING = 3;

/**
 * Track kapsul geser GPU bersama untuk SegmentedControl dan ChoiceChips.
 * Menjaga perpindahan indeks aktif memakai pegas `SPRING_PILL`, sementara
 * perubahan lebar kontainer (mis. resize viewport Web) langsung snap tanpa jitter.
 */
export function SlidingPillTrack({
  count,
  activeIndex,
  outerRadius,
  accessibilityRole = 'tablist',
  accessibilityLabel,
  children,
}: {
  count: number;
  activeIndex: number;
  outerRadius: number;
  accessibilityRole?: AccessibilityRole;
  accessibilityLabel?: string;
  children: ReactNode;
}) {
  const { dark, palette } = useResolvedTheme();
  const [trackWidth, setTrackWidth] = useState(0);
  const prevWidth = useRef(0);
  const translateX = useSharedValue(0);
  const itemWidth = count > 0 ? trackWidth / count : 0;

  useEffect(() => {
    if (itemWidth <= 0) return;
    const target = activeIndex * itemWidth;
    if (prevWidth.current !== trackWidth) {
      prevWidth.current = trackWidth;
      translateX.set(target);
      return;
    }
    translateX.set(withSpring(target, SPRING_PILL));
  }, [activeIndex, itemWidth, trackWidth, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }],
  }));

  const pillRadius = innerRadius(outerRadius, PADDING);
  const pillGradient: readonly [string, string] = dark
    ? [palette.surfacePressed, palette.surfacePressed]
    : [palette.surfacePrimary, palette.surfacePrimary];

  return (
    <View
      style={{
        borderRadius: outerRadius,
        borderCurve: 'continuous',
        padding: PADDING,
        backgroundColor: dark ? palette.surfaceSecondary : palette.surfaceSecondary,
        borderWidth: 1,
        borderColor: palette.borderSubtle,
      }}
    >
      <View
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        onLayout={(event) => {
          const width = Math.round(event.nativeEvent.layout.width);
          if (width > 0 && Math.abs(width - trackWidth) >= 1) {
            setTrackWidth(width);
          }
        }}
        style={{ flexDirection: 'row', position: 'relative' }}
      >
        {itemWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: itemWidth,
                borderRadius: pillRadius,
                borderCurve: 'continuous',
                overflow: 'hidden',
                borderWidth: 1,
                borderColor: palette.borderStrong,
                backgroundColor: dark ? palette.surfacePressed : palette.surfacePrimary,
                boxShadow: dark
                  ? '0 1px 4px rgba(0, 0, 0, 0.36)'
                  : '0 1px 3px rgba(9, 9, 11, 0.08)',
              },
              indicatorStyle,
            ]}
          >
            <LinearGradient
              colors={pillGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ position: 'absolute', inset: 0 }}
            />
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                left: 12,
                right: 12,
                height: 1,
                backgroundColor: dark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.85)',
              }}
            />
          </Animated.View>
        ) : null}
        {children}
      </View>
    </View>
  );
}
