import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { LiquidGlassView } from '@sbaiahmed1/react-native-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { memo, useContext, useEffect, useState } from 'react';
import { Platform, StyleSheet, View, type TextStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useKeyboardState } from 'react-native-keyboard-controller';
import Animated, {
  interpolate,
  interpolateColor,
  ReduceMotion,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { font, radius, spacing, useResolvedTheme } from '@/theme';
import { fallbackTabIcon, tabIcons } from '@/theme/icons';
import { SPRING_PILL, TIMING_FAST } from '@/theme/motion';
import { useMetrics } from '@/theme/responsive';
import { AppIcon } from './app-icon';
import { PressableScale } from './pressable-scale';

const IS_WEB = Platform.OS === 'web';

const DockTabItem = memo(function DockTabItem({
  route,
  index,
  position,
  labelSize,
  label,
  focused,
  showAllLabels,
  onPress,
}: {
  route: string;
  index: number;
  position: SharedValue<number>;
  labelSize: number;
  label: string;
  focused: boolean;
  showAllLabels: boolean;
  onPress: () => void;
}) {
  const { dark } = useResolvedTheme();
  const icon = tabIcons[route] ?? fallbackTabIcon;
  const active = dark ? '#80A6FF' : '#154BC5';
  const idle = dark ? '#C5C6CC' : '#51545D';
  const labelStyle = useAnimatedStyle(() => ({
    color: interpolateColor(Math.abs(position.get() - index), [0.25, 0.85], [active, idle]),
  }));
  const tintStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.max(0, (0.85 - Math.abs(position.get() - index)) / 0.6)),
  }));
  const iconMotionStyle = useAnimatedStyle(() => {
    const proximity = Math.max(0, 1 - Math.abs(position.get() - index));
    return { transform: [{ scale: 1 + proximity * 0.14 }] };
  });

  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <PressableScale
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        aria-selected={focused}
        accessibilityLabel={label}
        haptic={focused ? false : 'selection'}
        focusRing={false}
        scaleTo={0.94}
        dimTo={0.84}
        hitSlop={0}
        onPress={onPress}
        style={{
          height: showAllLabels ? 48 : 52,
          borderRadius: radius.full,
          borderCurve: 'continuous',
          flexDirection: showAllLabels ? 'row' : 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: showAllLabels ? 6 : 4,
          paddingHorizontal: showAllLabels ? 4 : 1,
          backgroundColor: 'transparent',
        }}
      >
        <Animated.View style={iconMotionStyle}>
          <AppIcon name={icon} size={showAllLabels ? 18 : 20} color={idle} />
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, tintStyle]}>
            <AppIcon name={icon} size={showAllLabels ? 18 : 20} color={active} active />
          </Animated.View>
        </Animated.View>

        <Animated.Text
          numberOfLines={1}
          adjustsFontSizeToFit={!showAllLabels}
          minimumFontScale={0.82}
          style={[
            {
              fontSize: labelSize,
              lineHeight: showAllLabels ? 16 : 12,
              letterSpacing: showAllLabels ? -0.15 : -0.2,
              fontFamily: focused ? font.semibold : font.medium,
            },
            labelStyle,
            IS_WEB ? ({ whiteSpace: 'nowrap' } as unknown as TextStyle) : null,
          ]}
        >
          {label}
        </Animated.Text>
      </PressableScale>
    </View>
  );
});

// Use tab units so the lens stays centered after a rotation or resize.
export function tabPosition(x: number, slotWidth: number, count: number) {
  'worklet';
  if (slotWidth <= 0 || count < 2) return 0;
  return Math.max(0, Math.min(count - 1, x / slotWidth - 0.5));
}

function DockGlass({ dark }: { dark: boolean }) {
  const fallback = Platform.OS === 'android' && Platform.Version < 33;
  return (
    <View pointerEvents="none" style={styles.glass}>
      {!fallback && (
        <LiquidGlassView
          glassType="clear"
          glassTintColor={dark ? '#212126' : '#F7F8FC'}
          glassOpacity={0.3}
          isInteractive={false}
          style={styles.glass}
        />
      )}
      <LinearGradient
        colors={dark ? ['rgba(50,50,54,0.84)', 'rgba(34,34,38,0.87)'] : ['rgba(255,255,255,0.86)', 'rgba(236,239,247,0.84)']}
        style={[styles.glass, { borderWidth: 1, borderColor: dark ? '#FFFFFF18' : '#17173218' }]}
      />
    </View>
  );
}

export function LiquidTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { dark } = useResolvedTheme();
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
  const [tabListWidth, setTabListWidth] = useState(0);
  const slotWidth = tabListWidth / tabCount;
  const selected = state.index;
  const position = useSharedValue(selected);
  const raised = useSharedValue(0);
  const suppressClickUntil = useSharedValue(0);
  const labelSize = showAllLabels ? 12 : Math.min(10, Math.max(8, (slotWidth || 56) / 5.75));

  useEffect(() => {
    position.set(withSpring(selected, SPRING_PILL));
  }, [selected, position]);

  const selectTab = (index: number) => {
    const route = state.routes[index];
    if (!route) return;
    const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (event.defaultPrevented) {
      position.set(withSpring(selected, SPRING_PILL));
    } else if (selected !== index) {
      navigation.navigate(route.name, route.params);
    }
  };

  // Vertical movement belongs to scrolling. A horizontal drag previews the
  // destination without mounting intermediate screens or intercepting taps.
  const pan = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .failOffsetY([-12, 12])
    .onBegin(() => {
      suppressClickUntil.set(0);
    })
    .onStart((event) => {
      raised.set(withTiming(1, TIMING_FAST));
      position.set(tabPosition(event.x, slotWidth, tabCount));
    })
    .onUpdate((event) => {
      position.set(tabPosition(event.x, slotWidth, tabCount));
    })
    .onEnd((event, success) => {
      if (!success || !slotWidth) return;
      // RN Web may dispatch a click to the original tab after a drag.
      // A fresh pointer-down clears the guard immediately.
      if (IS_WEB) suppressClickUntil.set(Date.now() + 200);
      const next = Math.round(tabPosition(event.x, slotWidth, tabCount));
      position.set(withSpring(next, {
        duration: 400, dampingRatio: 0.8, velocity: event.velocityX / slotWidth,
        overshootClamping: true, reduceMotion: ReduceMotion.System,
      }));
      scheduleOnRN(selectTab, next);
    })
    .onFinalize((_event, success) => {
      raised.set(withTiming(0, TIMING_FAST));
      if (!success) position.set(withSpring(selected, SPRING_PILL));
    });

  const lensStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: position.get() * slotWidth },
      { scaleX: interpolate(raised.get(), [0, 1], [1, 1.15]) },
      { scaleY: interpolate(raised.get(), [0, 1], [1, 1.12]) },
    ],
  }));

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
        paddingHorizontal: showAllLabels ? spacing.lg : metrics.isCompact ? 6 : spacing.sm + 2,
        paddingTop: spacing.xs,
        paddingBottom: Math.max(insets.bottom + 4, spacing.sm),
        alignItems: 'center',
      }}
    >
      <View style={[styles.dock, { maxWidth: showAllLabels ? 680 : 440 }]}>
        <DockGlass dark={dark} />
        <GestureDetector gesture={pan} touchAction="pan-y">
          <View
            accessibilityRole="tablist"
            accessibilityLabel="Navigasi utama"
            onLayout={(event) => setTabListWidth(event.nativeEvent.layout.width)}
            style={{ flexDirection: 'row', alignItems: 'center' }}
          >
            {slotWidth > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[styles.lens, { width: slotWidth + 8, borderColor: dark ? '#FFFFFF62' : '#FFFFFFE6' }, lensStyle]}
              >
                <LinearGradient
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0.85, y: 1 }}
                  colors={dark
                    ? ['#FFFFFF38', '#FFFFFF0D', '#12131B36', '#FFFFFF22']
                    : ['#FFFFFFFF', '#FFFFFF80', '#DBE6FF80', '#FFFFFFCA']}
                  locations={[0, 0.32, 0.74, 1]}
                  style={styles.glass}
                />
              </Animated.View>
            )}
            {state.routes.map((route, index) => (
              <DockTabItem
                key={route.key}
                route={route.name}
                index={index}
                position={position}
                labelSize={labelSize}
                label={String(descriptors[route.key].options.title ?? route.name)}
                focused={selected === index}
                showAllLabels={showAllLabels}
                onPress={() => {
                  if (IS_WEB && Date.now() < suppressClickUntil.get()) return;
                  selectTab(index);
                }}
              />
            ))}
          </View>
        </GestureDetector>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    width: '100%',
    borderRadius: radius.full,
    paddingHorizontal: 5,
    boxShadow: '0 5px 18px rgba(0,0,0,0.16)',
  },
  glass: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  lens: {
    position: 'absolute',
    top: -3,
    bottom: -3,
    left: -4,
    borderRadius: radius.full,
    borderWidth: 1,
    boxShadow: '0 2px 6px rgba(0,0,0,0.16), inset 0 1px 2px rgba(255,255,255,0.16)',
  },
});
