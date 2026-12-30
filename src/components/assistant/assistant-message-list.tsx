import { useEffect } from 'react';
import { Image } from 'expo-image';
import { View } from 'react-native';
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

import { describeAgentAction } from '@/ai/agent-action-runner';
import type { ChatMessage, ChatMessageAttachment, FinancialContextSnapshot } from '@/ai/types';
import { AppIcon } from '@/components/app-icon';
import {
  Attachment,
  AttachmentContent,
  AttachmentMedia,
  AttachmentMeta,
  AttachmentTitle,
  Avatar,
  AvatarFallback,
  Badge,
  Bubble,
  BubbleContent,
  Button,
  Marker,
  MarkerContent,
  MarkerIcon,
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageTimestamp,
  Trace,
  TraceCollapsible,
  TraceIcon,
  TraceLine,
  TraceTitle,
  useShadcnTokens,
} from '@/components/ui';
import { confidenceLabel, formatMessageTime, receiptDocumentLabel } from './assistant-helpers';
import { RichMessageText } from './assistant-markdown';

function TypingDot({ delay }: { delay: number }) {
  const tokens = useShadcnTokens();
  const pulse = useSharedValue(0);

  useEffect(() => {
    pulse.set(
      withDelay(
        delay,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 300, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System }),
            withTiming(0, { duration: 300, easing: Easing.in(Easing.quad), reduceMotion: ReduceMotion.System }),
            withDelay(240, withTiming(0, { duration: 1, reduceMotion: ReduceMotion.System })),
          ),
          -1,
          false,
        ),
      ),
    );
  }, [delay, pulse]);

  const dotStyle = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.get(), [0, 1], [0.3, 1]),
    transform: [{ translateY: interpolate(pulse.get(), [0, 1], [0, -3]) }],
  }));

  return (
    <Animated.View
      style={[
        {
          width: 6,
          height: 6,
          borderRadius: 99,
          backgroundColor: tokens.brand,
        },
        dotStyle,
      ]}
    />
  );
}

export function AssistantTypingRow() {
  const tokens = useShadcnTokens();
  return (
    <Message align="start" accessibilityLabel="Arus AI sedang memproses" accessibilityLiveRegion="polite">
      <MessageAvatar>
        <Avatar size="sm">
          <AvatarFallback>
            <AppIcon name="bot" size={14} color={tokens.foreground} />
          </AvatarFallback>
        </Avatar>
      </MessageAvatar>
      <MessageContent>
        <Bubble variant="muted" style={{ paddingVertical: 10, paddingHorizontal: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <TypingDot delay={0} />
              <TypingDot delay={120} />
              <TypingDot delay={240} />
            </View>
            <MarkerContent>Membaca data lokal...</MarkerContent>
          </View>
        </Bubble>
      </MessageContent>
    </Message>
  );
}

function MessageAttachmentCard({
  attachment,
  inverse,
  onPreviewImage,
  onInspectExtraction,
}: {
  attachment: ChatMessageAttachment;
  inverse: boolean;
  onPreviewImage?: (uri: string) => void;
  onInspectExtraction?: (attachment: ChatMessageAttachment) => void;
}) {
  const isImage = attachment.type === 'image';
  return (
    <Attachment size="sm" inverse={inverse}>
      <AttachmentMedia
        variant={isImage ? 'image' : 'icon'}
        icon={isImage ? 'image' : 'mic'}
        size="sm"
        onPress={isImage ? () => onPreviewImage?.(attachment.uri) : undefined}
        accessibilityLabel={isImage ? 'Buka preview foto' : 'Lampiran suara'}
      >
        {isImage ? (
          <Image source={{ uri: attachment.uri }} contentFit="cover" style={{ width: '100%', height: '100%' }} />
        ) : null}
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle inverse={inverse}>{attachment.label}</AttachmentTitle>
        <AttachmentMeta inverse={inverse}>
          {isImage
            ? attachment.extraction
              ? receiptDocumentLabel(attachment.extraction.documentType)
              : 'Siap dianalisis'
            : 'Transkrip voice note'}
        </AttachmentMeta>
      </AttachmentContent>
      {isImage && attachment.extraction && onInspectExtraction ? (
        <Button
          variant={inverse ? 'secondary' : 'outline'}
          size="xs"
          onPress={() => onInspectExtraction(attachment)}
        >
          Detail
        </Button>
      ) : null}
    </Attachment>
  );
}

export function AssistantMessageRow({
  message,
  snapshot,
  isActivePendingMessage,
  onPreviewImage,
  onInspectExtraction,
  onOpenConfirmActions,
}: {
  message: ChatMessage;
  snapshot: FinancialContextSnapshot | null;
  isActivePendingMessage: boolean;
  onPreviewImage?: (uri: string) => void;
  onInspectExtraction?: (attachment: ChatMessageAttachment) => void;
  onOpenConfirmActions?: () => void;
}) {
  const tokens = useShadcnTokens();
  const isUser = message.role === 'user';
  const actions = message.proposedActions ?? [];
  const actionStatus = message.proposedActionStatus ?? 'pending';
  const confidenceText = confidenceLabel(message.confidence);

  return (
    <Message align={isUser ? 'end' : 'start'}>
      {!isUser ? (
        <MessageAvatar>
          <Avatar size="sm">
            <AvatarFallback>
              <AppIcon name="bot" size={14} color={tokens.foreground} />
            </AvatarFallback>
          </Avatar>
        </MessageAvatar>
      ) : null}

      <MessageContent>
        <Bubble variant={isUser ? 'default' : 'ghost'} align={isUser ? 'end' : 'start'}>
          {message.attachment ? (
            <MessageAttachmentCard
              attachment={message.attachment}
              inverse={isUser}
              onPreviewImage={onPreviewImage}
              onInspectExtraction={onInspectExtraction}
            />
          ) : null}

          <BubbleContent>
            <RichMessageText content={message.content} inverse={isUser} />
          </BubbleContent>
        </Bubble>

        {!isUser && actions.length ? (
          <Trace>
            <TraceCollapsible
              title={
                actionStatus === 'saved'
                  ? `${actions.length} aksi sudah tersimpan`
                  : `${actions.length} draft aksi menunggu konfirmasi`
              }
              status={actionStatus === 'saved' ? 'success' : 'idle'}
              defaultOpen={actionStatus === 'pending'}
              trailing={
                actionStatus === 'pending' && isActivePendingMessage && onOpenConfirmActions ? (
                  <Button variant="default" size="xs" onPress={onOpenConfirmActions}>
                    Konfirmasi
                  </Button>
                ) : actionStatus === 'saved' ? (
                  <Badge variant="success">Tersimpan</Badge>
                ) : null
              }
            >
              {actions.map((action, index) => (
                <TraceLine key={`${action.type}-${index}`} status={actionStatus === 'saved' ? 'success' : 'idle'}>
                  <TraceIcon status={actionStatus === 'saved' ? 'success' : 'idle'} />
                  <TraceTitle>{describeAgentAction(action, snapshot)}</TraceTitle>
                </TraceLine>
              ))}
            </TraceCollapsible>
          </Trace>
        ) : null}

        <MessageFooter>
          <MessageTimestamp>{formatMessageTime(message.createdAt)}</MessageTimestamp>
          {!isUser && confidenceText && message.confidence !== 'high' ? (
            <Badge variant={message.confidence === 'low' ? 'warning' : 'secondary'}>
              {confidenceText}
            </Badge>
          ) : null}
        </MessageFooter>
      </MessageContent>
    </Message>
  );
}

export function AssistantThreadHeaderMarker({ currentDate }: { currentDate?: string }) {
  return (
    <Marker variant="separator">
      <MarkerIcon name="shield" />
      <MarkerContent>{currentDate ? `Sesi lokal · ${currentDate}` : 'Sesi lokal · Privat'}</MarkerContent>
    </Marker>
  );
}
