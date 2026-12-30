import Animated from 'react-native-reanimated';

import { font, radius, spacing, useResolvedTheme } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { ENTER_FAB, EXIT_FAB } from '@/theme/motion';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';
import { useScreenInsets } from './screen-scaffold';

type FloatingActionButtonProps = {
  label?: string;
  onPress: () => void;
};

export function FloatingActionButton({ label = 'Tambah', onPress }: FloatingActionButtonProps) {
  const { dark, palette } = useResolvedTheme();
  const { fabBottom } = useScreenInsets();

  const glowShadow = dark
    ? '0 10px 26px rgba(0, 0, 0, 0.55), 0 2px 8px rgba(0, 0, 0, 0.44)'
    : '0 8px 22px rgba(9, 9, 11, 0.16), 0 2px 6px rgba(9, 9, 11, 0.08)';

  return (
    <Animated.View
      entering={ENTER_FAB}
      exiting={EXIT_FAB}
      pointerEvents="box-none"
      style={{ position: 'absolute', zIndex: 20, right: spacing.md, bottom: fabBottom }}
    >
      <PressableScale
        accessibilityLabel={`${label} baru`}
        accessibilityHint="Membuka formulir pencatatan"
        accessibilityRole="button"
        haptic="light"
        debounceMs={700}
        scaleTo={0.93}
        dimTo={0.86}
        onPress={onPress}
        style={{
          borderRadius: radius.full,
          borderCurve: 'continuous',
          overflow: 'hidden',
          borderWidth: 1,
          borderColor: dark ? 'rgba(255, 255, 255, 0.20)' : 'rgba(9, 9, 11, 0.12)',
          backgroundColor: palette.accentPrimary,
          minHeight: 46,
          paddingHorizontal: spacing.md + 2,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.xs,
          boxShadow: glowShadow,
        }}
      >
        <AppIcon name={uiIcons.plus} size={18} color={palette.onAccent} strokeWidth={2.5} />
        <AppText variant="headline" style={{ color: palette.onAccent, fontFamily: font.semibold, letterSpacing: -0.15 }}>
          {label}
        </AppText>
      </PressableScale>
    </Animated.View>
  );
}
