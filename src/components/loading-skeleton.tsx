import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { spacing } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { ScreenScaffold } from './screen-scaffold';
import { Skeleton } from './ui/skeleton';

export function LoadingSkeleton() {
  const metrics = useMetrics();
  return (
    <ScreenScaffold>
      <SafeAreaView
        edges={['top']}
        accessibilityLabel="Memuat"
        style={{
          flex: 1,
          padding: metrics.gutter,
          gap: spacing.md,
          width: '100%',
          maxWidth: metrics.contentMaxWidth,
          alignSelf: 'center',
        }}
      >
        <View style={{ gap: spacing.xs }}>
          <Skeleton width="28%" height={12} borderRadius={6} delay={0} />
          <Skeleton width="56%" height={26} borderRadius={8} delay={1} />
        </View>
        <Skeleton width="100%" height={140} borderRadius={metrics.cardRadius} delay={1} />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Skeleton width="100%" height={84} borderRadius={metrics.compactRadius} delay={2} />
          </View>
          <View style={{ flex: 1 }}>
            <Skeleton width="100%" height={84} borderRadius={metrics.compactRadius} delay={3} />
          </View>
        </View>
        <Skeleton width="100%" height={176} borderRadius={metrics.cardRadius} delay={2} />
      </SafeAreaView>
    </ScreenScaffold>
  );
}
