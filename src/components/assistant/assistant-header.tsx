import { Text, View } from 'react-native';

import type { AiProviderConfig } from '@/ai/types';
import { AppIcon } from '@/components/app-icon';
import { Avatar, AvatarBadge, AvatarFallback, Badge, Button, Separator, useShadcnTokens } from '@/components/ui';
import { font } from '@/theme';

export function AssistantHeader({
  config,
  messageCount,
  asking,
  onClearChat,
  onOpenProviderSettings,
}: {
  config: AiProviderConfig | null;
  messageCount: number;
  asking: boolean;
  onClearChat: () => void;
  onOpenProviderSettings: () => void;
}) {
  const tokens = useShadcnTokens();
  const clearDisabled = messageCount === 0 && !asking;
  const statusText = asking
    ? 'Sedang memproses permintaan...'
    : config
      ? 'Lokal & siap membantu'
      : 'Provider belum dikonfigurasi';

  return (
    <View style={{ width: '100%' }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          paddingVertical: 10,
        }}
      >
        <Avatar size="default">
          <AvatarFallback>
            <AppIcon name="bot" size={17} color={tokens.foreground} />
          </AvatarFallback>
          <AvatarBadge tone={asking ? 'warning' : config ? 'success' : 'muted'} />
        </Avatar>

        <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text numberOfLines={1} style={{ fontFamily: font.semibold, fontSize: 15, lineHeight: 20, color: tokens.foreground }}>
              Arus AI
            </Text>
            <Badge variant={config ? 'secondary' : 'outline'}>
              {config ? config.chatModel : 'Belum diatur'}
            </Badge>
          </View>
          <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 12, lineHeight: 16, color: tokens.mutedForeground }}>
            {statusText}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Button
            variant="outline"
            size="icon-sm"
            icon="sliders-horizontal"
            rounded
            accessibilityLabel="Pengaturan Provider AI"
            onPress={onOpenProviderSettings}
          />
          <Button
            variant="outline"
            size="icon-sm"
            icon="trash"
            rounded
            disabled={clearDisabled}
            accessibilityLabel="Bersihkan chat"
            onPress={onClearChat}
          />
        </View>
      </View>
      <Separator />
    </View>
  );
}
