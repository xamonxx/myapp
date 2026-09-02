import * as Haptics from 'expo-haptics';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { colors } from '@/theme';

type Haptic = 'selection' | 'light' | 'medium' | false;

type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode;
  /** Gaya untuk lapisan yang dianimasikan. */
  style?: StyleProp<ViewStyle>;
  /** Gaya untuk wadah sentuh terluar, misalnya `flex` di dalam baris. */
  containerStyle?: StyleProp<ViewStyle>;
  /** Skala saat ditekan. Elemen kecil butuh perubahan lebih besar agar terasa. */
  scaleTo?: number;
  dimTo?: number;
  haptic?: Haptic;
  /** Menahan penekanan beruntun, misalnya agar navigasi tidak terdorong dua kali. */
  debounceMs?: number;
};

function triggerHaptic(haptic: Haptic) {
  if (!haptic) return;
  const run = haptic === 'selection'
    ? Haptics.selectionAsync()
    : Haptics.impactAsync(haptic === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  void run.catch(() => undefined);
}

/**
 * Umpan balik tekan dijalankan di UI thread lewat satu shared value 0→1.
 *
 * Versi sebelumnya memakai boolean `pressed` dari render-prop `Pressable`:
 * skala dan opacity-nya melompat seketika ke nilai akhir lalu melompat balik.
 * Itu bukan transisi, hanya dua keadaan. Sekarang turunnya dipercepat singkat
 * (90 ms, sesuai DESIGN.md §9) dan naiknya memakai pegas ringan yang bisa
 * diinterupsi bila jari menekan lagi sebelum animasi selesai.
 */
const PRESS_IN = { duration: 90, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System } as const;
const PRESS_OUT = { damping: 18, stiffness: 260, mass: 0.6, reduceMotion: ReduceMotion.System } as const;

export function PressableScale({
  children,
  style,
  containerStyle,
  scaleTo = 0.97,
  dimTo = 0.78,
  haptic = 'selection',
  debounceMs = 0,
  onPress,
  onPressIn,
  onPressOut,
  disabled,
  hitSlop = 8,
  ...props
}: PressableScaleProps) {
  const blockedUntil = useRef(0);
  const [focused, setFocused] = useState(false);
  const press = useSharedValue(0);
  const { onFocus, onBlur, ...pressableProps } = props;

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

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(press.get(), [0, 1], [1, dimTo]),
    transform: [{ scale: interpolate(press.get(), [0, 1], [1, scaleTo]) }],
  }));

  return (
    <Pressable
      style={containerStyle}
      disabled={disabled}
      hitSlop={hitSlop}
      pressRetentionOffset={16}
      onPress={handlePress}
      onPressIn={(event) => { press.set(withTiming(1, PRESS_IN)); onPressIn?.(event); }}
      onPressOut={(event) => { press.set(withSpring(0, PRESS_OUT)); onPressOut?.(event); }}
      onFocus={(event) => { setFocused(true); onFocus?.(event); }}
      onBlur={(event) => { setFocused(false); onBlur?.(event); }}
      {...pressableProps}
    >
      <Animated.View style={[style, animatedStyle, focused && { boxShadow: `0 0 0 2px ${colors.accentPrimary}` }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}
