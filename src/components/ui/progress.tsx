import { useEffect, useState } from 'react';
import { View, type ColorValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { SPRING_SHEET } from '@/theme/motion';
import { useShadcnTokens } from './tokens';

/**
 * Progress indicator gaya `ui.shadcn.com/docs/components/base/progress`.
 */
export function Progress({
  value,
  color,
  trackColor,
  height = 6,
  label,
  style,
}: {
  value: number;
  color?: ColorValue;
  trackColor?: ColorValue;
  height?: number;
  label?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const tokens = useShadcnTokens();
  const target = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const [trackWidth, setTrackWidth] = useState(0);
  const fill = useSharedValue(0);

  useEffect(() => {
    fill.set(withSpring(target, SPRING_SHEET));
  }, [fill, target]);

  const fillStyle = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, fill.get()));
    if (trackWidth > 0) {
      return {
        width: trackWidth,
        transform: [{ translateX: -(1 - p) * trackWidth }],
      };
    }
    return {
      width: `${p * 100}%`,
    };
  });

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
      onLayout={(event) => {
        const w = event.nativeEvent.layout.width;
        if (w > 0 && Math.abs(w - trackWidth) >= 1) setTrackWidth(w);
      }}
      style={[
        {
          height,
          borderRadius: 999,
          backgroundColor: trackColor ?? tokens.secondary,
          overflow: 'hidden',
        },
        style,
      ]}
    >
      <Animated.View
        style={[
          {
            height: '100%',
            backgroundColor: color ?? tokens.primary,
            borderRadius: 999,
          },
          fillStyle,
        ]}
      />
    </View>
  );
}
