import { View } from 'react-native';

import type { AiProviderConfig, FinancialContextSnapshot } from '@/ai/types';
import { AppIcon } from '@/components/app-icon';
import {
  Badge,
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  Suggestion,
  Suggestions,
  useShadcnTokens,
} from '@/components/ui';

const PROMPT_STARTERS = [
  { text: 'List kan saldo saya', icon: 'wallet' as const },
  { text: 'Apakah pengeluaran bulan ini aman?', icon: 'trending-up' as const },
  { text: 'Catat makan siang 35000 dari BCA', icon: 'plus-circle' as const },
];

export function AssistantEmptyState({
  config,
  snapshot,
  onSelectPrompt,
  onOpenProviderSettings,
}: {
  config: AiProviderConfig | null;
  snapshot: FinancialContextSnapshot | null;
  onSelectPrompt: (text: string) => void;
  onOpenProviderSettings: () => void;
}) {
  const tokens = useShadcnTokens();

  return (
    <View style={{ flex: 1, justifyContent: 'center', paddingVertical: 16, gap: 16 }}>
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <AppIcon name="bot" size={20} color={tokens.foreground} />
          </EmptyMedia>
          <EmptyTitle>Asisten Keuangan Arus</EmptyTitle>
          <EmptyDescription>
            Tanyakan saldo, arus kas, utang/piutang, tabungan, atau scan struk belanja. Setiap draft aksi tetap menunggu konfirmasimu.
          </EmptyDescription>
        </EmptyHeader>

        <EmptyContent>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
            <Badge variant="secondary" icon="shield">
              {snapshot ? `Snapshot ${snapshot.currentDate}` : 'Menyiapkan snapshot lokal'}
            </Badge>
            <Badge variant={config ? 'success' : 'warning'} icon={config ? 'check-circle' : 'alert-circle'}>
              {config ? `Model: ${config.chatModel}` : 'Provider belum diatur'}
            </Badge>
          </View>

          {!config ? (
            <Button
              variant="default"
              size="sm"
              icon="sliders-horizontal"
              onPress={onOpenProviderSettings}
            >
              Atur Provider AI
            </Button>
          ) : null}
        </EmptyContent>
      </Empty>

      <Suggestions>
        {PROMPT_STARTERS.map((starter) => (
          <Suggestion
            key={starter.text}
            label={starter.text}
            icon={starter.icon}
            fullWidth
            onPress={() => onSelectPrompt(starter.text)}
          />
        ))}
      </Suggestions>
    </View>
  );
}
