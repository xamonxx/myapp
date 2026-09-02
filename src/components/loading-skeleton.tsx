import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { ScreenScaffold } from './screen-scaffold';

function Shimmer({ width, height, radius: corner, delay }: { width: `${number}%`; height: number; radius: number; delay: number }) {
  return <View style={{ width, height, borderRadius: corner, backgroundColor: colors.separator, marginTop: delay ? spacing.md : 0, opacity: 0.62 }} />;
}

export function LoadingSkeleton() {
  const metrics = useMetrics();
  return (
    <ScreenScaffold>
      <SafeAreaView edges={['top']} accessibilityLabel="Memuat" style={{ flex: 1, padding: metrics.gutter, gap: spacing.lg }}>
        <Shimmer width="38%" height={14} radius={radius.xs} delay={0} />
        <Shimmer width="78%" height={40} radius={radius.sm} delay={1} />
        <View style={{ height: spacing.sm }} />
        <Shimmer width="100%" height={168} radius={metrics.cardRadius} delay={0} />
        <Shimmer width="100%" height={120} radius={metrics.cardRadius} delay={1} />
      </SafeAreaView>
    </ScreenScaffold>
  );
}
