import { View, type ViewProps } from 'react-native';

import { colors, shadows, spacing } from '@/theme';
import { useMetrics } from '@/theme/responsive';

/**
 * Kebijakan material Arus.
 *
 * Glass hanya boleh dipakai pada navigasi, sheet, kontrol, tombol melayang, dan
 * satu kartu highlight per layar. Sebelumnya setiap Card merender glass, yang di
 * iOS berarti satu GlassView/BlurView per kartu — berat, dan membuat semua
 * permukaan terasa sama sehingga hierarkinya hilang.
 *
 * Kedalaman kartu biasa kini berasal dari beda permukaan, bayangan lembut, dan
 * highlight 1px di tepi atas. Bukan dari border.
 */
export type CardVariant = 'plain' | 'elevated' | 'flat' | 'highlight';

type CardProps = ViewProps & {
  variant?: CardVariant;
  /** Radius yang lebih kecil untuk kartu berdampingan. */
  compact?: boolean;
};

export function Card({ variant = 'plain', compact = false, style, children, ...props }: CardProps) {
  const metrics = useMetrics();
  const borderRadius = compact ? metrics.compactRadius : metrics.cardRadius;

  const base = {
    borderRadius,
    borderCurve: 'continuous' as const,
    padding: compact ? metrics.compactCardPadding : metrics.cardPadding,
    gap: spacing.sm,
  };

  if (variant === 'highlight') {
    return (
      <View style={[base, { backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.borderSubtle, overflow: 'hidden' }, style]} {...props}>
        {children}
      </View>
    );
  }

  const fill = variant === 'elevated' ? colors.surfaceElevated : colors.surfacePrimary;
  const shadow = variant === 'flat' ? undefined : variant === 'elevated' ? shadows.raised : shadows.surface;

  return (
    <View style={[base, { backgroundColor: fill, overflow: 'hidden', boxShadow: shadow }, style]} {...props}>
      {children}
      {variant === 'flat' ? null : (
        <View
          pointerEvents="none"
          style={{ position: 'absolute', top: 0, left: spacing.sm, right: spacing.sm, height: 1, backgroundColor: colors.edgeLight, opacity: 0.5 }}
        />
      )}
    </View>
  );
}
