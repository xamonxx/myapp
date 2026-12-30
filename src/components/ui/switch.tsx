import { useEffect } from 'react';
import { type StyleProp, type ViewStyle } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { PressableScale } from '@/components/pressable-scale';
import { SPRING_TACTILE } from '@/theme/motion';
import { useShadcnTokens } from './tokens';

export type SwitchProps = {
  checked: boolean;
  onCheckedChange?: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

const TRACK_W = 42;
const TRACK_H = 24;
const THUMB_SIZE = 18;
const THUMB_OFFSET = 3;
const TRAVEL = TRACK_W - THUMB_SIZE - THUMB_OFFSET * 2;

/**
 * Toggle Switch komposabel gaya `ui.shadcn.com/docs/components/base/switch`.
 */
export function Switch({ checked, onCheckedChange, disabled = false, accessibilityLabel, style }: SwitchProps) {
  const tokens = useShadcnTokens();
  const progress = useSharedValue(checked ? 1 : 0);

  useEffect(() => {
    progress.set(withSpring(checked ? 1 : 0, SPRING_TACTILE));
  }, [checked, progress]);

  const offTrack = tokens.dark ? '#27272A' : '#E4E4E7';
  const onTrack = tokens.primary;
  const offThumb = tokens.dark ? '#A1A1AA' : '#FFFFFF';
  const onThumb = tokens.primaryForeground;

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.get(), [0, 1], [offTrack, onTrack]),
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: progress.get() * TRAVEL }],
    backgroundColor: interpolateColor(progress.get(), [0, 1], [offThumb, onThumb]),
  }));

  return (
    <PressableScale
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      scaleTo={0.95}
      dimTo={0.9}
      hitSlop={6}
      onPress={() => onCheckedChange?.(!checked)}
      style={style}
    >
      <Animated.View
        style={[
          {
            width: TRACK_W,
            height: TRACK_H,
            borderRadius: 999,
            padding: THUMB_OFFSET,
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: checked ? tokens.primary : tokens.input,
            opacity: disabled ? 0.45 : 1,
          },
          trackStyle,
        ]}
      >
        <Animated.View
          style={[
            {
              width: THUMB_SIZE,
              height: THUMB_SIZE,
              borderRadius: 999,
            },
            thumbStyle,
          ]}
        />
      </Animated.View>
    </PressableScale>
  );
}
