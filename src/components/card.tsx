import { View, type ViewProps } from 'react-native';

import { shadows, spacing, useResolvedTheme } from '@/theme';
import { useMetrics } from '@/theme/responsive';

export type CardVariant = 'plain' | 'elevated' | 'flat' | 'highlight';

type CardProps = ViewProps & {
  variant?: CardVariant;
  /** Padding & radius lebih rapat untuk kartu padat atau grid berdampingan. */
  compact?: boolean;
};

/**
 * Permukaan Card terstandar gaya `ui.shadcn.com` (surface + 1px hairline border +
 * elevasi ringan di mode terang/elevated) tanpa dekorasi berlebih.
 */
export function Card({ variant = 'plain', compact = false, style, children, ...props }: CardProps) {
  const { dark, palette } = useResolvedTheme();
  const metrics = useMetrics();
  const borderRadius = compact ? metrics.compactRadius : metrics.cardRadius;
  const padding = compact ? metrics.compactCardPadding : metrics.cardPadding;

  const fill =
    variant === 'flat'
      ? palette.surfaceSecondary
      : variant === 'elevated' || variant === 'highlight'
        ? palette.surfaceElevated
        : palette.surfacePrimary;

  const borderColor =
    variant === 'highlight' ? palette.borderStrong : palette.borderSubtle;

  const shadow =
    variant === 'flat'
      ? undefined
      : variant === 'elevated' || variant === 'highlight'
        ? dark
          ? shadows.raised
          : '0 4px 16px rgba(9, 9, 11, 0.06), 0 1px 2px rgba(9, 9, 11, 0.04)'
        : dark
          ? shadows.surface
          : '0 1px 4px rgba(9, 9, 11, 0.04)';

  return (
    <View
      style={[
        {
          borderRadius,
          borderCurve: 'continuous',
          padding,
          gap: spacing.sm,
          backgroundColor: fill,
          borderWidth: 1,
          borderColor,
          overflow: 'hidden',
          boxShadow: shadow,
        },
        style,
      ]}
      {...props}
    >
      {children}
    </View>
  );
}
