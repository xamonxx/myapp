import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { memo, useContext, useEffect, useRef, useState } from 'react';
import { Platform, View, type LayoutChangeEvent, type TextStyle } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font, radius, shadows, spacing, useResolvedTheme } from '@/theme';
import { fallbackTabIcon, tabIcons } from '@/theme/icons';
import { SPRING_PILL, TIMING_FAST } from '@/theme/motion';
import { useMetrics } from '@/theme/responsive';
import { AppIcon } from './app-icon';
import { GlassSurface } from './glass-surface';
import { PressableScale } from './pressable-scale';

const IS_WEB = Platform.OS === 'web';

const DockTabItem = memo(function DockTabItem({
  route,
  label,
  focused,
  showAllLabels,
  onPress,
}: {
  route: string;
  label: string;
  focused: boolean;
  showAllLabels: boolean;
  onPress: () => void;
}) {
  const { palette } = useResolvedTheme();
  const progress = useSharedValue(focused ? 1 : 0);
  const icon = tabIcons[route] ?? fallbackTabIcon;

  useEffect(() => {
    progress.set(withSpring(focused ? 1 : 0, SPRING_PILL));
  }, [focused, progress]);

  const iconMotionStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(progress.get(), [0, 1], [1, 1.06]) },
      { translateY: interpolate(progress.get(), [0, 1], [0, showAllLabels ? -0.5 : -1]) },
    ],
  }));

  const activeIconColor = palette.textPrimary;
  const activeTextColor = palette.textPrimary;
  const idleIconColor = palette.textTertiary;
  const idleTextColor = palette.textSecondary;

  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <PressableScale
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        haptic={focused ? false : 'selection'}
        focusRing={false}
        scaleTo={0.94}
        dimTo={0.84}
        hitSlop={4}
        onPress={onPress}
        style={{
          height: showAllLabels ? 44 : 46,
          borderRadius: radius.full,
          borderCurve: 'continuous',
          flexDirection: showAllLabels ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: showAllLabels ? 6 : 2,
          paddingHorizontal: showAllLabels ? 10 : 4,
          backgroundColor: 'transparent',
        }}
      >
        <Animated.View style={iconMotionStyle}>
          <AppIcon
            name={icon}
            size={showAllLabels ? 17 : 18}
            color={focused ? activeIconColor : idleIconColor}
            active={focused}
          />
        </Animated.View>

        <Animated.Text
          numberOfLines={1}
          adjustsFontSizeToFit={!showAllLabels}
          minimumFontScale={0.82}
          style={[
            {
              fontSize: showAllLabels ? 12.5 : 9.5,
              lineHeight: showAllLabels ? 16 : 11,
              letterSpacing: showAllLabels ? -0.15 : -0.2,
              fontFamily: focused ? font.semibold : font.medium,
              color: focused ? activeTextColor : idleTextColor,
              opacity: showAllLabels || focused ? 1 : 0.78,
            },
            IS_WEB ? ({ whiteSpace: 'nowrap' } as unknown as TextStyle) : null,
          ]}
        >
          {label}
        </Animated.Text>
      </PressableScale>
    </View>
  );
});

/**
 * Floating Vercel × iOS 26 Liquid Glass Capsule Dock (144Hz Zero-Layout-Commit):
 * - Menggunakan 6 slot lebar tetap di seluruh ukuran layar sehingga tidak memicu
 *   Yoga layout reflow atau `LinearTransition` saat berpindah tab.
 * - Pergeseran kapsul sorot murni melalui GPU transform (`translateX`) pada UI thread.
 */
export function LiquidTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { dark, palette } = useResolvedTheme();
  const insets = useSafeAreaInsets();
  const metrics = useMetrics();
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);
  const keyboardVisible = useKeyboardState((kb) => kb.isVisible);
  const activeRoute = state.routes[state.index];
  const hideOnKeyboard = Boolean(
    activeRoute && descriptors[activeRoute.key]?.options?.tabBarHideOnKeyboard && keyboardVisible && Platform.OS !== 'web',
  );
  const showAllLabels = metrics.width >= 720;
  const tabCount = Math.max(state.routes.length, 1);
  const gap = showAllLabels ? 4 : 0;

  const [tabListWidth, setTabListWidth] = useState(0);
  const prevSlotWidth = useRef(0);

  const indicatorX = useSharedValue(0);
  const indicatorOpacity = useSharedValue(0);

  const slotWidth = tabListWidth > 0 ? (tabListWidth - gap * (tabCount - 1)) / tabCount : 0;
  const targetX = slotWidth > 0 ? state.index * (slotWidth + gap) : 0;

  useEffect(() => {
    if (slotWidth <= 0) return;

    if (prevSlotWidth.current !== slotWidth) {
      const firstSnap = prevSlotWidth.current === 0;
      prevSlotWidth.current = slotWidth;
      indicatorX.set(targetX);
      if (firstSnap) indicatorOpacity.set(withTiming(1, TIMING_FAST));
      else indicatorOpacity.set(1);
      return;
    }

    indicatorX.set(withSpring(targetX, SPRING_PILL));
    indicatorOpacity.set(1);
  }, [indicatorOpacity, indicatorX, slotWidth, targetX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    opacity: indicatorOpacity.get(),
    transform: [{ translateX: indicatorX.get() }],
  }));

  const handleTabListLayout = (event: LayoutChangeEvent) => {
    const measured = Math.round(event.nativeEvent.layout.width);
    if (measured > 0 && Math.abs(measured - tabListWidth) >= 1) {
      setTabListWidth(measured);
    }
  };

  const dockShadow =
    Platform.OS === 'android'
      ? undefined
      : dark
        ? shadows.floating
        : '0 10px 28px rgba(9, 9, 11, 0.10), 0 2px 6px rgba(9, 9, 11, 0.05)';

  const pillBorder = palette.borderStrong;

  return (
    <View
      pointerEvents={hideOnKeyboard ? 'none' : 'box-none'}
      onLayout={(event) => reportHeight?.(hideOnKeyboard ? 0 : event.nativeEvent.layout.height)}
      style={{
        position: 'absolute',
        zIndex: 100,
        left: 0,
        right: 0,
        bottom: 0,
        opacity: hideOnKeyboard ? 0 : 1,
        transform: [{ translateY: hideOnKeyboard ? 96 : 0 }],
        paddingHorizontal: showAllLabels ? spacing.lg : spacing.sm + 2,
        paddingTop: spacing.xs,
        paddingBottom: Math.max(insets.bottom + 4, spacing.sm),
        alignItems: 'center',
      }}
    >
      <GlassSurface
        borderRadius={radius.full}
        intensity="strong"
        interactive
        elevated={Platform.OS !== 'android'}
        containerStyle={{
          width: '100%',
          maxWidth: showAllLabels ? 680 : 440,
          boxShadow: dockShadow,
          elevation: Platform.OS === 'android' ? 8 : undefined,
        }}
        style={{ padding: 5 }}
      >
        <View
          accessibilityRole="tablist"
          onLayout={handleTabListLayout}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            position: 'relative',
            gap,
          }}
        >
          {slotWidth > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: slotWidth,
                  borderRadius: radius.full,
                  borderCurve: 'continuous',
                  overflow: 'hidden',
                  borderWidth: 1,
                  borderColor: pillBorder,
                  backgroundColor: dark ? palette.surfacePressed : palette.surfacePrimary,
                },
                indicatorStyle,
              ]}
            >
              <View
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 16,
                  right: 16,
                  height: 1,
                  backgroundColor: dark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.9)',
                }}
              />
            </Animated.View>
          ) : null}

          {state.routes.map((route, index) => {
            const focused = state.index === index;
            const label = String(descriptors[route.key].options.title ?? route.name);
            return (
              <DockTabItem
                key={route.key}
                route={route.name}
                label={label}
                focused={focused}
                showAllLabels={showAllLabels}
                onPress={() => {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    navigation.navigate(route.name, route.params);
                  }
                }}
              />
            );
          })}
        </View>
      </GlassSurface>
    </View>
  );
}
