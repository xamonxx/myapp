import { View } from 'react-native';

import { spacing } from '@/theme';
import { AppIcon } from './app-icon';
import { Button, Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, useShadcnTokens } from './ui';

export function DataLoadError({ onRetry }: { onRetry: () => void }) {
  const tokens = useShadcnTokens();
  return (
    <View style={{ paddingHorizontal: spacing.md }}>
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon" style={{ backgroundColor: tokens.warningSoft }}>
            <AppIcon name="alert-triangle" size={20} color={tokens.warning} />
          </EmptyMedia>
          <EmptyTitle>Data belum dapat dimuat</EmptyTitle>
          <EmptyDescription>Catatan tetap aman. Coba muat ulang halaman.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" size="sm" icon="refresh" onPress={onRetry}>
            Muat ulang
          </Button>
        </EmptyContent>
      </Empty>
    </View>
  );
}
