import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable as RNPressable, type GestureResponderEvent, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { Pressable as GesturePressable } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useResolvedTheme } from '@/theme';
import { SPRING_TACTILE, TIMING_PRESS_IN } from '@/theme/motion';

const IS_WEB = Platform.OS === 'web';

type Haptic = 'selection' | 'light' | 'medium' | false;

type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  /** Gaya untuk lapisan yang dianimasikan. */
  style?: StyleProp<ViewStyle>;
  /** Gaya untuk wadah sentuh terluar, misalnya `flex` di dalam baris. */
  containerStyle?: StyleProp<ViewStyle>;
  /** Skala saat ditekan. */
  scaleTo?: number;
  dimTo?: number;
  haptic?: Haptic;
  /** Menahan penekanan beruntun agar navigasi tidak terdorong dua kali. */
  debounceMs?: number;
  /** Menampilkan focus ring saat navigasi keyboard (`:focus-visible`). */
  focusRing?: boolean;
};

function triggerHaptic(haptic: Haptic) {
  if (!haptic || Platform.OS === 'web') return;
  const run =
    haptic === 'selection'
      ? Haptics.selectionAsync()
      : Haptics.impactAsync(haptic === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  void run.catch(() => undefined);
}

/**
 * Umpan balik tekan Apple-grade: respons instan 75ms saat pointer-down,
 * release pegas interruptible di UI thread, tanpa kotak focus-outline biru saat diklik mouse/sentuh.
 */
export function PressableScale({
  children,
  style,
  containerStyle,
  scaleTo = 0.97,
  dimTo = 0.84,
  haptic = 'selection',
  debounceMs = 0,
  focusRing = true,
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  hitSlop = 6,
  ...props
}: PressableScaleProps) {
  const { palette } = useResolvedTheme();
  const blockedUntil = useRef(0);
  const pointerDownRef = useRef(false);
  const pointerResetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [keyboardFocused, setKeyboardFocused] = useState(false);
  const press = useSharedValue(0);
  const { onFocus, onBlur, ...pressableProps } = props;
  const interactive = Boolean(onPress) && !disabled;

  useEffect(() => () => {
    if (pointerResetTimer.current) clearTimeout(pointerResetTimer.current);
  }, []);

  const handlePress = useCallback<NonNullable<PressableProps['onPress']>>(
    (event) => {
      if (!onPress || disabled) return;
      if (debounceMs > 0) {
        const now = Date.now();
        if (now < blockedUntil.current) return;
        blockedUntil.current = now + debounceMs;
      }
      triggerHaptic(haptic);
      onPress(event);
    },
    [debounceMs, disabled, haptic, onPress],
  );

  const animatedStyle = useAnimatedStyle(() => {
    const p = press.get();
    const pressScale = interpolate(p, [0, 1], [1, scaleTo]);
    return {
      opacity: interpolate(p, [0, 1], [1, dimTo]),
      transform: [{ scale: pressScale }],
    };
  });

  const webPressableReset = IS_WEB
    ? ({ cursor: disabled ? 'default' : 'pointer', outlineStyle: 'none' } as unknown as ViewStyle)
    : null;

  if (!IS_WEB) {
    return (
      <GesturePressable
        {...(pressableProps as Record<string, unknown>)}
        style={containerStyle}
        disabled={disabled}
        hitSlop={hitSlop}
        onPress={(event) => handlePress(event as unknown as GestureResponderEvent)}
        onPressIn={(event) => {
          if (interactive) press.set(withTiming(1, TIMING_PRESS_IN));
          onPressIn?.(event as unknown as GestureResponderEvent);
        }}
        onPressOut={(event) => {
          if (interactive) press.set(withSpring(0, SPRING_TACTILE));
          onPressOut?.(event as unknown as GestureResponderEvent);
        }}
      >
        <Animated.View style={[style, animatedStyle]}>
          {children}
        </Animated.View>
      </GesturePressable>
    );
  }

  return (
    <RNPressable
      style={[webPressableReset, containerStyle]}
      disabled={disabled}
      hitSlop={hitSlop}
      pressRetentionOffset={16}
      onPress={handlePress}
      onPressIn={(event) => {
        pointerDownRef.current = true;
        if (keyboardFocused) setKeyboardFocused(false);
        if (interactive) press.set(withTiming(1, TIMING_PRESS_IN));
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        if (interactive) press.set(withSpring(0, SPRING_TACTILE));
        if (pointerResetTimer.current) clearTimeout(pointerResetTimer.current);
        pointerResetTimer.current = setTimeout(() => {
          pointerDownRef.current = false;
        }, 0);
        onPressOut?.(event);
      }}
      onFocus={(event) => {
        if (!pointerDownRef.current) {
          const target = event.nativeEvent?.target as unknown as { matches?: (selector: string) => boolean } | undefined;
          setKeyboardFocused(Boolean(target?.matches?.(':focus-visible')));
        }
        onFocus?.(event);
      }}
      onBlur={(event) => {
        pointerDownRef.current = false;
        if (keyboardFocused) setKeyboardFocused(false);
        onBlur?.(event);
      }}
      {...pressableProps}
    >
      <Animated.View
        style={[
          style,
          animatedStyle,
          focusRing && keyboardFocused ? { boxShadow: `0 0 0 2px ${palette.accentPrimary}` } : null,
        ]}
      >
        {children}
      </Animated.View>
    </RNPressable>
  );
}
