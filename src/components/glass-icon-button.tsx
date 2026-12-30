import { View, type ColorValue } from 'react-native';
import Animated from 'react-native-reanimated';

import { font, radius, useResolvedTheme } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { ENTER_SOFT, EXIT_SOFT } from '@/theme/motion';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { GlassSurface } from './glass-surface';
import { PressableScale } from './pressable-scale';

export function GlassIconButton({
  icon,
  color,
  label,
  onPress,
  disabled = false,
  badgeCount = 0,
  badgeTone = 'accent',
}: {
  icon: Glyph;
  color: ColorValue;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  badgeCount?: number;
  badgeTone?: 'accent' | 'danger' | 'warning';
}) {
  const { palette } = useResolvedTheme();
  const badgeBg =
    badgeTone === 'danger'
      ? palette.negative
      : badgeTone === 'warning'
        ? palette.warning
        : palette.accentPrimary;

  return (
    <View style={{ position: 'relative' }}>
      <GlassSurface
        borderRadius={radius.md}
        intensity="regular"
        elevated={false}
        containerStyle={{ width: 40, height: 40 }}
        style={{ flex: 1 }}
      >
        <PressableScale
          accessibilityLabel={badgeCount > 0 ? `${label} (${badgeCount} belum dibaca)` : label}
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          disabled={disabled}
          scaleTo={0.9}
          dimTo={0.75}
          hitSlop={4}
          onPress={onPress}
          containerStyle={{ flex: 1 }}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
        >
          <AppIcon name={icon} size={18} color={color} />
        </PressableScale>
      </GlassSurface>

      {badgeCount > 0 ? (
        <Animated.View
          entering={ENTER_SOFT}
          exiting={EXIT_SOFT}
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -4,
            right: -4,
            minWidth: 18,
            height: 18,
            paddingHorizontal: 4,
            borderRadius: radius.full,
            backgroundColor: badgeBg,
            borderWidth: 2,
            borderColor: palette.canvas,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppText
            variant="micro"
            numberOfLines={1}
            style={{
              fontSize: 9.5,
              lineHeight: 11,
              color: palette.onAccent,
              fontFamily: font.bold,
              fontVariant: ['tabular-nums'],
            }}
          >
            {badgeCount > 9 ? '9+' : String(badgeCount)}
          </AppText>
        </Animated.View>
      ) : null}
    </View>
  );
}
