import { useEffect, useState, type PropsWithChildren } from 'react';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { SPRING_PILL, SPRING_UI } from '@/theme/motion';
import { AppIcon } from './app-icon';

/**
 * Kontainer dropdown/accordion berbasis pegas critically damped (interruptible):
 * - Mengukur tinggi alami sejak kondisi tertutup (`open=false`) memakai
 *   lapisan absolut sehingga tidak ada lonjakan 1-frame saat pertama dibuka.
 * - Aman saat dibuka/tutup berulang kali di Web, iOS, dan Android.
 */
export function CollapsibleContent({
  open,
  children,
  style,
}: PropsWithChildren<{ open: boolean; style?: StyleProp<ViewStyle> }>) {
  const [contentHeight, setContentHeight] = useState(0);
  const progress = useSharedValue(open ? 1 : 0);

  useEffect(() => {
    progress.set(withSpring(open ? 1 : 0, SPRING_UI));
  }, [open, progress]);

  const containerStyle = useAnimatedStyle(() => {
    const p = Math.max(0, Math.min(1, progress.get()));
    return {
      height: contentHeight > 0 ? p * contentHeight : open ? undefined : 0,
      opacity: interpolate(p, [0, 0.25, 1], [0, 0.5, 1]),
      overflow: 'hidden',
    };
  });

  const innerMotionStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(progress.get(), [0, 1], [-6, 0]) }],
  }));

  const floatOutOfFlow = contentHeight > 0 || !open;

  return (
    <Animated.View
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      aria-hidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={containerStyle}
    >
      <Animated.View
        onLayout={(event) => {
          const next = Math.ceil(event.nativeEvent.layout.height);
          if (Math.abs(next - contentHeight) > 0.5) {
            setContentHeight(next);
          }
        }}
        style={[
          floatOutOfFlow ? { position: 'absolute', left: 0, right: 0, top: 0 } : null,
          innerMotionStyle,
          style,
        ]}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

/** Ikon chevron yang berputar mulus 0° ↔ 180° dengan pegas terkalibrasi. */
export function AnimatedChevron({
  open,
  size = 16,
  color,
}: {
  open: boolean;
  size?: number;
  color?: ColorValue;
}) {
  const rotation = useSharedValue(open ? 180 : 0);

  useEffect(() => {
    rotation.set(withSpring(open ? 180 : 0, SPRING_PILL));
  }, [open, rotation]);

  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.get()}deg` }],
  }));

  return (
    <Animated.View style={style}>
      <AppIcon name="chevron-down" size={size} color={color} />
    </Animated.View>
  );
}
