import { useCallback, useEffect, useState, type RefObject } from 'react';
import { Image } from 'expo-image';
import { Platform, Text, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import type { AiProviderConfig } from '@/ai/types';
import { AppIcon } from '@/components/app-icon';
import {
  Attachment,
  AttachmentContent,
  AttachmentMedia,
  AttachmentMeta,
  AttachmentRemove,
  AttachmentTitle,
  Badge,
  Button,
  Card,
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
  useShadcnTokens,
} from '@/components/ui';
import { font } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { formatDuration, type StagedReceiptImage } from './assistant-helpers';

export const COMPOSER_MIN_HEIGHT = 40;
export const COMPOSER_MAX_HEIGHT = 112;
const COMPOSER_INPUT_PADDING_Y = 8;
const COMPOSER_INPUT_PADDING_X = 12;
const RECORDER_WAVEFORM_BARS = [10, 16, 8, 22, 12, 26, 16, 11, 24, 14, 28, 18, 10, 24, 14, 20, 9, 26, 12, 22, 16, 10, 24, 14];

function WaveformBar({ baseHeight, index, metering }: { baseHeight: number; index: number; metering?: number }) {
  const tokens = useShadcnTokens();
  const pulse = useSharedValue(0.45);

  useEffect(() => {
    const duration = 380 + (index % 4) * 90;
    pulse.set(
      withDelay(
        (index % 6) * 55,
        withRepeat(
          withSequence(
            withTiming(1, { duration, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.System }),
            withTiming(0.38, { duration, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.System }),
          ),
          -1,
          false,
        ),
      ),
    );
  }, [index, pulse]);

  const normalizedMetering =
    typeof metering === 'number' && Number.isFinite(metering)
      ? Math.max(0.3, Math.min(1.15, (metering + 55) / 50))
      : 1;

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: pulse.get() * normalizedMetering }],
    opacity: interpolate(pulse.get(), [0.38, 1], [0.42, index % 4 === 0 ? 0.92 : 0.68]),
  }));

  return (
    <Animated.View
      style={[
        {
          width: 2,
          height: baseHeight,
          borderRadius: 99,
          backgroundColor: index % 4 === 0 ? tokens.foreground : tokens.mutedForeground,
        },
        animatedStyle,
      ]}
    />
  );
}

function RecordingBar({
  seconds,
  busy,
  metering,
  onCancel,
  onSend,
}: {
  seconds: number;
  busy: boolean;
  metering?: number;
  onCancel: () => void;
  onSend: () => void;
}) {
  const tokens = useShadcnTokens();

  return (
    <View style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 8 }}>
      <InputGroupButton
        variant="outline"
        size="icon-sm"
        icon="trash"
        disabled={busy}
        accessibilityLabel="Batalkan voice note"
        onPress={onCancel}
      />

      <Badge variant={busy ? 'secondary' : 'destructive'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 99,
              backgroundColor: busy ? tokens.mutedForeground : tokens.destructive,
            }}
          />
          <Text
            style={{
              fontFamily: font.semibold,
              fontSize: 12,
              lineHeight: 15,
              color: busy ? tokens.mutedForeground : tokens.destructive,
              fontVariant: ['tabular-nums'],
            }}
          >
            {busy ? 'Transkrip...' : formatDuration(seconds)}
          </Text>
        </View>
      </Badge>

      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          flex: 1,
          minWidth: 0,
          height: 30,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 3,
          overflow: 'hidden',
          opacity: busy ? 0.4 : 1,
        }}
      >
        {RECORDER_WAVEFORM_BARS.map((height, index) => (
          <WaveformBar key={`${height}-${index}`} baseHeight={height} index={index} metering={metering} />
        ))}
      </View>

      <InputGroupButton
        variant={busy ? 'secondary' : 'default'}
        size="icon-sm"
        icon={busy ? 'more-horizontal' : 'send'}
        disabled={busy}
        accessibilityLabel={busy ? 'Memproses voice note' : 'Kirim voice note'}
        onPress={onSend}
      />
    </View>
  );
}

export function AssistantPromptComposer({
  inputRef,
  config,
  draft,
  draftRef,
  asking,
  mediaBusy,
  recording,
  recordingSeconds,
  recordingMetering,
  stagedReceiptImage,
  pendingActionsCount,
  onChangeDraft,
  onSend,
  onCancelRequest,
  onOpenAttachment,
  onRemoveStagedImage,
  onPreviewStagedImage,
  onStartVoice,
  onCancelVoice,
  onStopVoice,
  onOpenConfirmActions,
  onOpenProviderSettings,
}: {
  inputRef: RefObject<TextInput | null>;
  config: AiProviderConfig | null;
  draft: string;
  draftRef: RefObject<string>;
  asking: boolean;
  mediaBusy: boolean;
  recording: boolean;
  recordingSeconds: number;
  recordingMetering?: number;
  stagedReceiptImage: StagedReceiptImage | null;
  pendingActionsCount: number;
  onChangeDraft: (next: string) => void;
  onSend: () => Promise<void>;
  onCancelRequest: () => void;
  onOpenAttachment: () => void;
  onRemoveStagedImage: () => void;
  onPreviewStagedImage: (uri: string) => void;
  onStartVoice: () => void;
  onCancelVoice: () => void;
  onStopVoice: () => void;
  onOpenConfirmActions: () => void;
  onOpenProviderSettings: () => void;
}) {
  const tokens = useShadcnTokens();
  const metrics = useMetrics();
  const [composerHeight, setComposerHeight] = useState(COMPOSER_MIN_HEIGHT);

  const calculateComposerHeight = useCallback(
    (text: string) => {
      if (!text) return COMPOSER_MIN_HEIGHT;

      const contentWidth = Math.min(metrics.width - metrics.gutter * 2, metrics.contentMaxWidth);
      const inputWidth = Math.max(120, contentWidth - COMPOSER_INPUT_PADDING_X * 2 - 4);
      const approximateCharacterWidth = Platform.OS === 'web' ? 8.1 : 7.8;
      const charactersPerLine = Math.max(14, Math.floor(inputWidth / approximateCharacterWidth));
      const lineCount = text
        .split('\n')
        .reduce((total, line) => total + Math.max(1, Math.ceil(line.length / charactersPerLine)), 0);

      return Math.min(
        COMPOSER_MAX_HEIGHT,
        Math.max(COMPOSER_MIN_HEIGHT, lineCount * 20 + COMPOSER_INPUT_PADDING_Y * 2),
      );
    },
    [metrics.contentMaxWidth, metrics.gutter, metrics.width],
  );

  useEffect(() => {
    setComposerHeight(calculateComposerHeight(draft));
  }, [calculateComposerHeight, draft]);

  const handleContentSizeChange = useCallback(
    (contentHeight: number) => {
      const currentText = draftRef.current;
      if (!currentText) {
        setComposerHeight(COMPOSER_MIN_HEIGHT);
        return;
      }
      const estimated = calculateComposerHeight(currentText);
      const clampedMeasured =
        Number.isFinite(contentHeight) && contentHeight > 0
          ? Math.min(COMPOSER_MAX_HEIGHT, Math.max(COMPOSER_MIN_HEIGHT, Math.ceil(contentHeight)))
          : estimated;
      setComposerHeight(Platform.OS === 'web' ? Math.max(estimated, clampedMeasured) : clampedMeasured);
    },
    [calculateComposerHeight, draftRef],
  );

  const busy = asking || mediaBusy;
  const hasSendableInput = Boolean(draft.trim()) || Boolean(stagedReceiptImage);
  const canSend = hasSendableInput && !busy && !recording;
  const sendDisabled = !asking && !canSend;
  const submitVariant = asking ? 'destructive' : canSend ? 'default' : 'secondary';
  const submitIcon = asking ? 'stop' : mediaBusy ? 'more-horizontal' : 'send';
  const submitLabel = asking ? 'Batalkan pesan' : mediaBusy ? 'Memproses media' : 'Kirim pesan';

  return (
    <View style={{ gap: 8 }}>
      {pendingActionsCount ? (
        <Card
          size="sm"
          variant="muted"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingVertical: 8,
            paddingHorizontal: 12,
          }}
        >
          <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppIcon name="clipboard-check" size={15} color={tokens.brand} />
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.medium, fontSize: 12.5, color: tokens.foreground }}>
              {pendingActionsCount} draft aksi menunggu konfirmasi
            </Text>
          </View>
          <Button size="xs" variant="default" onPress={onOpenConfirmActions}>
            Tinjau
          </Button>
        </Card>
      ) : null}

      <InputGroup
        accentBorderColor={recording ? tokens.destructive : undefined}
      >
        {recording ? (
          <RecordingBar
            seconds={recordingSeconds}
            busy={mediaBusy}
            metering={recordingMetering}
            onCancel={onCancelVoice}
            onSend={onStopVoice}
          />
        ) : (
          <>
            {stagedReceiptImage ? (
              <InputGroupAddon align="block-start">
                <Attachment size="sm" style={{ flex: 1 }}>
                  <AttachmentMedia
                    variant="image"
                    size="sm"
                    accessibilityLabel="Buka preview foto"
                    onPress={() => onPreviewStagedImage(stagedReceiptImage.uri)}
                  >
                    <Image
                      source={{ uri: stagedReceiptImage.uri }}
                      contentFit="cover"
                      style={{ width: '100%', height: '100%' }}
                    />
                  </AttachmentMedia>
                  <AttachmentContent>
                    <AttachmentTitle>Foto siap dikirim</AttachmentTitle>
                    <AttachmentMeta>Tambahkan instruksi jika perlu</AttachmentMeta>
                  </AttachmentContent>
                  <AttachmentRemove
                    disabled={busy}
                    accessibilityLabel="Hapus foto"
                    onPress={onRemoveStagedImage}
                  />
                </Attachment>
              </InputGroupAddon>
            ) : null}

            <InputGroupTextarea
              ref={inputRef}
              accessibilityLabel="Pesan ke Asisten"
              returnKeyType={Platform.OS === 'web' ? 'send' : 'default'}
              submitBehavior="newline"
              scrollEnabled={composerHeight >= COMPOSER_MAX_HEIGHT}
              editable={!mediaBusy}
              currentHeight={composerHeight}
              maxAutoHeight={COMPOSER_MAX_HEIGHT}
              placeholder={
                stagedReceiptImage
                  ? 'Tambahkan catatan untuk foto ini...'
                  : config
                    ? 'Tanyakan saldo, transaksi, atau perintah ke Arus AI...'
                    : 'Atur provider AI terlebih dulu untuk mulai chat...'
              }
              value={draft}
              onChangeText={onChangeDraft}
              onContentSizeChange={(event) => handleContentSizeChange(event.nativeEvent.contentSize.height)}
              onKeyPress={(event) => {
                if (Platform.OS !== 'web' || event.nativeEvent.key !== 'Enter') return;
                const nativeEvent = event.nativeEvent as typeof event.nativeEvent & {
                  shiftKey?: boolean;
                  isComposing?: boolean;
                  keyCode?: number;
                };
                if (nativeEvent.shiftKey || nativeEvent.isComposing || nativeEvent.keyCode === 229) return;
                if (asking || mediaBusy || recording) return;
                if (!draftRef.current.trim() && !stagedReceiptImage) return;
                event.preventDefault();
                void onSend();
              }}
              style={{
                width: '100%',
                height: composerHeight,
                maxHeight: COMPOSER_MAX_HEIGHT,
                paddingHorizontal: COMPOSER_INPUT_PADDING_X,
                paddingTop: COMPOSER_INPUT_PADDING_Y + 2,
                paddingBottom: COMPOSER_INPUT_PADDING_Y - 2,
              }}
            />

            <InputGroupAddon align="block-end">
              <InputGroupButton
                variant="outline"
                size="icon-sm"
                icon="plus"
                disabled={busy}
                accessibilityLabel="Lampirkan foto struk atau bukti transfer"
                onPress={onOpenAttachment}
              />
              <InputGroupButton
                variant="ghost"
                size="icon-sm"
                icon="mic"
                disabled={asking || mediaBusy || Boolean(stagedReceiptImage)}
                accessibilityLabel="Rekam voice note"
                onPress={onStartVoice}
              />

              <Button
                variant="ghost"
                size="xs"
                icon={config ? 'bot' : 'sliders-horizontal'}
                rounded
                onPress={onOpenProviderSettings}
                accessibilityLabel={config ? `Provider aktif ${config.chatModel}` : 'Atur Provider AI'}
                style={{ paddingHorizontal: 8, minHeight: 28, maxWidth: 168 }}
              >
                {config ? config.chatModel : 'Atur provider'}
              </Button>

              <View style={{ marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <InputGroupButton
                  variant={submitVariant}
                  size="icon-sm"
                  icon={submitIcon}
                  disabled={sendDisabled}
                  accessibilityLabel={submitLabel}
                  onPress={asking ? onCancelRequest : () => void onSend()}
                />
              </View>
            </InputGroupAddon>
          </>
        )}
      </InputGroup>
    </View>
  );
}
