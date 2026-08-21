import { View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

export function LoadingSkeleton() {
  return <View accessibilityLabel="Memuat" style={{ flex: 1, padding: spacing.lg, gap: spacing.xl, backgroundColor: colors.background }}><View style={{ width: '38%', height: 14, borderRadius: radius.xs, backgroundColor: colors.separator }} /><View style={{ width: '78%', height: 44, borderRadius: radius.sm, backgroundColor: colors.separator }} /><View style={{ width: '100%', height: 180, borderRadius: radius.xl, backgroundColor: colors.surface }} /><View style={{ width: '100%', height: 120, borderRadius: radius.xl, backgroundColor: colors.surface }} /></View>;
}
