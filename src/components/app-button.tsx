import { useRef } from 'react';
import { ActivityIndicator, View, type StyleProp, type ViewStyle } from 'react-native';

import { showError } from '@/stores/feedback-store';
import { font, radius, spacing, useResolvedTheme, type Palette } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { PressableScale } from './pressable-scale';

type Variant = 'primary' | 'secondary' | 'glass' | 'ghost' | 'destructive';
type Size = 'sm' | 'md' | 'lg';

const SIZE_HEIGHT: Record<Size, number> = {
  sm: 36,
  md: 42,
  lg: 46,
};

function paletteFor(variant: Variant, palette: Palette, dark: boolean) {
  if (variant === 'secondary') {
    return {
      backgroundColor: dark ? 'rgba(255, 255, 255, 0.03)' : palette.surfacePrimary,
      borderColor: palette.borderStrong,
      borderWidth: 1,
      color: palette.textPrimary,
    };
  }
  if (variant === 'glass') {
    return {
      backgroundColor: palette.surfaceSecondary,
      borderColor: palette.borderSubtle,
      borderWidth: 1,
      color: palette.textPrimary,
    };
  }
  if (variant === 'ghost') {
    return {
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      color: palette.textPrimary,
    };
  }
  if (variant === 'destructive') {
    return {
      backgroundColor: palette.negativeSoft,
      borderColor: dark ? 'rgba(248, 113, 113, 0.30)' : 'rgba(220, 38, 38, 0.24)',
      borderWidth: 1,
      color: palette.negative,
    };
  }
  return {
    backgroundColor: palette.accentPrimary,
    borderColor: palette.accentPrimary,
    borderWidth: 1,
    color: palette.onAccent,
  };
}

/**
 * Tombol aksi bergaya `ui.shadcn.com` (kontras monokrom tinggi, border tajam 1px, nol gradien berlebih).
 */
export function AppButton({
  title,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading = false,
  disabled = false,
  onPress,
  style,
}: {
  title: string;
  variant?: Variant;
  size?: Size;
  icon?: Glyph;
  iconRight?: Glyph;
  loading?: boolean;
  disabled?: boolean;
  onPress?: () => void | Promise<void>;
  style?: StyleProp<ViewStyle>;
}) {
  const { dark, palette: themePalette } = useResolvedTheme();
  const pending = useRef(false);
  const inactive = disabled || loading;
  const palette = disabled
    ? {
        backgroundColor: themePalette.surfaceSecondary,
        borderColor: themePalette.borderSubtle,
        borderWidth: 1,
        color: themePalette.textTertiary,
      }
    : paletteFor(variant, themePalette, dark);

  const height = SIZE_HEIGHT[size];
  const corner = size === 'sm' ? radius.sm : radius.md;

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={loading ? `${title}, memproses` : title}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      haptic="light"
      scaleTo={0.975}
      dimTo={0.86}
      hitSlop={4}
      onPress={async () => {
        if (inactive || pending.current || !onPress) return;
        pending.current = true;
        try {
          await onPress();
        } catch (error) {
          showError('Tindakan belum selesai', error instanceof Error ? error.message : 'Coba lagi.');
        } finally {
          pending.current = false;
        }
      }}
      containerStyle={style}
      style={{
        minHeight: height,
        width: '100%',
        borderRadius: corner,
        borderCurve: 'continuous',
        borderWidth: palette.borderWidth,
        borderColor: palette.borderColor,
        backgroundColor: palette.backgroundColor,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.xs,
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs }}>
        {loading ? (
          <ActivityIndicator size="small" color={palette.color} />
        ) : icon ? (
          <AppIcon name={icon} size={size === 'sm' ? 15 : 17} color={palette.color} strokeWidth={2} />
        ) : null}
        <AppText
          variant={size === 'sm' ? 'caption' : 'headline'}
          numberOfLines={1}
          style={{ color: palette.color, fontFamily: font.semibold, textAlign: 'center', letterSpacing: -0.1 }}
        >
          {loading ? 'Memproses…' : title}
        </AppText>
        {!loading && iconRight ? (
          <AppIcon name={iconRight} size={size === 'sm' ? 15 : 17} color={palette.color} strokeWidth={2} />
        ) : null}
      </View>
    </PressableScale>
  );
}
