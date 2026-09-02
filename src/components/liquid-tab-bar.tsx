import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useContext, useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  interpolateColor,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, font, radius, spacing } from '@/theme';
import { fallbackTabIcon, tabIcons } from '@/theme/icons';
import { useMetrics } from '@/theme/responsive';
import { PressableScale } from './pressable-scale';

const FOCUS = { duration: 160, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System } as const;

/**
 * Satu tab. Ikon outline dan filled ditumpuk lalu disilang-pudarkan, sehingga
 * perubahan bentuk sekaligus warnanya ikut beranimasi — `color` pada komponen
 * ikon sendiri bukan properti yang bisa dianimasikan.
 */
function TabItem({
  route,
  label,
  focused,
  onPress,
}: {
  route: string;
  label: string;
  focused: boolean;
  onPress: () => void;
}) {
  const metrics = useMetrics();
  const progress = useSharedValue(focused ? 1 : 0);
  const icon = tabIcons[route] ?? fallbackTabIcon;
  const idle = colors.textTertiary;
  const active = colors.accent;

  useEffect(() => {
    progress.set(withTiming(focused ? 1 : 0, FOCUS));
  }, [focused, progress]);

  const pillStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const outlineStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.get() }));
  const filledStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const labelStyle = useAnimatedStyle(() => ({ color: interpolateColor(progress.get(), [0, 1], [idle, active]) }));

  return (
    <PressableScale
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      haptic={focused ? false : 'selection'}
      scaleTo={0.96}
      dimTo={0.72}
      containerStyle={{ flex: 1 }}
      style={{
        minHeight: 56,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
        paddingHorizontal: 2,
      }}
      onPress={onPress}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', inset: 0, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.surfaceSelected },
          pillStyle,
        ]}
      />

      <View style={{ width: metrics.tabIconSize, height: metrics.tabIconSize }}>
        <Animated.View style={[{ position: 'absolute' }, outlineStyle]}>
          <MaterialCommunityIcons name={icon.outline} size={metrics.tabIconSize} color={idle} />
        </Animated.View>
        <Animated.View style={[{ position: 'absolute' }, filledStyle]}>
          <MaterialCommunityIcons name={icon.filled} size={metrics.tabIconSize} color={active} />
        </Animated.View>
      </View>

      <Animated.Text
        numberOfLines={1}
        style={[
          {
            fontSize: metrics.tabLabelSize,
            lineHeight: Math.round(metrics.tabLabelSize * 1.3),
            textAlign: 'center',
            fontFamily: focused ? font.bold : font.medium,
          },
          labelStyle,
        ]}
      >
        {label}
      </Animated.Text>
    </PressableScale>
  );
}

/** Navigasi solid dan stabil seperti ledger; highlight hanya berada pada tab aktif. */
export function LiquidTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const metrics = useMetrics();
  const reportHeight = useContext(BottomTabBarHeightCallbackContext);

  return (
    <View
      onLayout={(event) => reportHeight?.(event.nativeEvent.layout.height)}
      style={{
        position: 'absolute',
        zIndex: 100,
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: spacing.xs,
        paddingTop: spacing.xs,
        paddingBottom: Math.max(insets.bottom, spacing.xs),
        backgroundColor: colors.surfacePrimary,
        borderTopWidth: 1,
        borderTopColor: colors.borderSubtle,
      }}
    >
      <View style={{ width: '100%', maxWidth: metrics.contentMaxWidth, alignSelf: 'center', flexDirection: 'row' }}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const label = String(descriptors[route.key].options.title ?? route.name);
          return (
            <TabItem
              key={route.key}
              route={route.name}
              label={label}
              focused={focused}
              onPress={() => {
                const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}
