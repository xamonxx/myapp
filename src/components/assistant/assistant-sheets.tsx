import { Image } from 'expo-image';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { describeAgentAction } from '@/ai/agent-action-runner';
import type { AgentAction, FinancialContextSnapshot, ReceiptExtractionResult } from '@/ai/types';
import { AppIcon } from '@/components/app-icon';
import { BottomSheet } from '@/components/bottom-sheet';
import { GestureModal } from '@/components/gesture-modal';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Separator,
  useShadcnTokens,
} from '@/components/ui';
import { font } from '@/theme';
import { confidenceLabel, receiptDocumentLabel } from './assistant-helpers';
import { MessageTable } from './assistant-markdown';

export function AssistantAttachmentSheet({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (source: 'camera' | 'library') => void;
}) {
  return (
    <BottomSheet visible={visible} title="Lampirkan foto" onClose={onClose}>
      <View style={{ gap: 10 }}>
        <Button variant="default" icon="camera" onPress={() => onPick('camera')}>
          Ambil foto struk
        </Button>
        <Button variant="outline" icon="image" onPress={() => onPick('library')}>
          Upload dari galeri
        </Button>
      </View>
      <Alert icon="info">
        <AlertTitle>Pembacaan otomatis lokal</AlertTitle>
        <AlertDescription>
          Arus akan membaca struk, bukti pembelian, bukti transfer, atau mutasi lalu membuat draft. Data baru tersimpan setelah kamu konfirmasi.
        </AlertDescription>
      </Alert>
    </BottomSheet>
  );
}

export function AssistantConfirmActionsSheet({
  visible,
  actions,
  snapshot,
  saving,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  actions: AgentAction[];
  snapshot: FinancialContextSnapshot | null;
  saving: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const tokens = useShadcnTokens();

  return (
    <BottomSheet visible={visible} title="Konfirmasi aksi AI" onClose={onClose} dismissible={!saving}>
      <View style={{ gap: 10 }}>
        {actions.map((action, index) => (
          <Card key={`${action.type}-${index}`} variant="muted" size="sm">
            <CardHeader>
              <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: tokens.radius.sm,
                    backgroundColor: tokens.brandSoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <AppIcon name="clipboard-check" size={15} color={tokens.brand} />
                </View>
                <CardTitle style={{ flex: 1, fontSize: 14 }}>{describeAgentAction(action, snapshot)}</CardTitle>
              </View>
              <Badge variant="outline">{action.type}</Badge>
            </CardHeader>
            {action.rationale ? <CardDescription>{action.rationale}</CardDescription> : null}
          </Card>
        ))}
      </View>

      <View style={{ gap: 8 }}>
        <Button variant="default" icon="check" loading={saving} onPress={() => void onConfirm()}>
          Simpan aksi ini
        </Button>
        <Button variant="outline" disabled={saving} onPress={onClose}>
          Batal
        </Button>
      </View>
    </BottomSheet>
  );
}

export function AssistantReceiptPreviewSheet({
  visible,
  extraction,
  imageUri,
  onClose,
}: {
  visible: boolean;
  extraction: ReceiptExtractionResult | null;
  imageUri: string | null;
  onClose: () => void;
}) {
  const tokens = useShadcnTokens();
  if (!extraction) return null;

  const amount = extraction.totalAmount === null ? '-' : `Rp ${extraction.totalAmount.toLocaleString('id-ID')}`;
  const confidence = confidenceLabel(extraction.confidence) ?? extraction.confidence;

  return (
    <BottomSheet visible={visible} title="Hasil scan foto" onClose={onClose}>
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          contentFit="cover"
          style={{
            width: '100%',
            aspectRatio: 16 / 9,
            borderRadius: tokens.radius.md,
            backgroundColor: tokens.muted,
            borderWidth: 1,
            borderColor: tokens.border,
          }}
        />
      ) : null}

      <Card variant="muted" size="sm">
        <CardHeader>
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <Badge variant="secondary">{receiptDocumentLabel(extraction.documentType)}</Badge>
            <CardTitle numberOfLines={2}>
              {extraction.merchantName ?? extraction.destinationName ?? 'Dokumen finansial'}
            </CardTitle>
          </View>
          <Text style={{ fontFamily: font.semibold, fontSize: 16, color: tokens.brand, fontVariant: ['tabular-nums'] }}>
            {amount}
          </Text>
        </CardHeader>
        <Separator />
        <CardContent style={{ gap: 4 }}>
          <CardDescription>Tanggal: {extraction.transactionDate ?? 'belum terbaca'}</CardDescription>
          <CardDescription>Akun / metode: {extraction.sourceAccountHint ?? extraction.paymentMethodHint ?? 'perlu dicek'}</CardDescription>
          <CardDescription>Keyakinan: {confidence}</CardDescription>
        </CardContent>
      </Card>

      {extraction.items.length ? (
        <View style={{ gap: 6 }}>
          <Text style={{ fontFamily: font.semibold, fontSize: 12, textTransform: 'uppercase', color: tokens.mutedForeground }}>
            Item terbaca
          </Text>
          <MessageTable
            rows={[
              '| Item | Qty | Total |',
              '| --- | --- | --- |',
              ...extraction.items.slice(0, 8).map((item) => `| ${item.name} | ${item.quantity ?? '-'} | Rp ${item.total.toLocaleString('id-ID')} |`),
            ]}
          />
        </View>
      ) : null}

      {extraction.warnings.length ? (
        <Alert variant="warning" icon="alert-triangle">
          <AlertTitle>Perlu dicek kembali</AlertTitle>
          <AlertDescription>{extraction.warnings.join('\n')}</AlertDescription>
        </Alert>
      ) : null}

      <Button variant="secondary" onPress={onClose}>
        Tutup
      </Button>
    </BottomSheet>
  );
}

export function AssistantImagePreviewModal({ uri, onClose }: { uri: string | null; onClose: () => void }) {
  const safeArea = useSafeAreaInsets();
  const tokens = useShadcnTokens();

  return (
    <GestureModal
      visible={Boolean(uri)}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      rootStyle={{
        backgroundColor: 'rgba(6, 6, 8, 0.94)',
        paddingTop: safeArea.top + 16,
        paddingBottom: safeArea.bottom + 16,
        paddingHorizontal: 16,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Button
        variant="secondary"
        size="icon"
        icon="close"
        rounded
        accessibilityLabel="Tutup preview foto"
        onPress={onClose}
        containerStyle={{ position: 'absolute', top: safeArea.top + 16, right: 16, zIndex: 2 }}
      />
      {uri ? (
        <Image
          source={{ uri }}
          contentFit="contain"
          style={{ width: '100%', height: '80%', borderRadius: tokens.radius.lg }}
        />
      ) : null}
    </GestureModal>
  );
}
