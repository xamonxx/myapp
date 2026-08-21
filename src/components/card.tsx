import { View, type ViewProps } from 'react-native';

import { colors, radius, shadows, spacing } from '@/theme';

export function Card({ style, ...props }: ViewProps) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: radius.xl,
          borderCurve: 'continuous',
          padding: spacing.lg,
          gap: spacing.sm,
          boxShadow: shadows.surface,
        },
        style,
      ]}
      {...props}
    />
  );
}
