import type { Glyph } from '@/theme/icons';
import { AppIcon } from './app-icon';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle, useShadcnTokens } from './ui';

export function EmptyState({ icon, title, message }: { icon: Glyph; title: string; message: string }) {
  const tokens = useShadcnTokens();
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <AppIcon name={icon} size={20} color={tokens.foreground} />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{message}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
