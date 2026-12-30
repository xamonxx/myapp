import { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { TIMING_PULSE } from '@/theme/motion';
import { useShadcnTokens } from './tokens';

/**
 * Placeholder loading gaya `ui.shadcn.com/docs/components/base/skeleton`.
 */
export function Skeleton({
  width = '100%',
  height = 16,
  borderRadius,
  delay = 0,
  style,
}: {
  width?: `${number}%` | number;
  height?: number;
  borderRadius?: number;
  delay?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const tokens = useShadcnTokens();
  const reducedMotion = useReducedMotion();
  const pulse = useSharedValue(0.45);

  useEffect(() => {
    if (reducedMotion) {
      pulse.set(0.5);
      return;
    }
    pulse.set(
      withDelay(
        delay * 110,
        withRepeat(
          withSequence(
            withTiming(0.8, TIMING_PULSE),
            withTiming(0.38, TIMING_PULSE),
          ),
          -1,
          false,
        ),
      ),
    );
  }, [delay, pulse, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: borderRadius ?? tokens.radius.md,
          borderCurve: 'continuous',
          backgroundColor: tokens.muted,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}
