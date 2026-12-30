import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, TextInput, View } from 'react-native';
import { KeyboardAvoidingView, useKeyboardState } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { analyzeReceiptImage, askArusAi, transcribeVoiceNote } from '@/ai/ai-client';
import { runAgentActions } from '@/ai/agent-action-runner';
import { buildFinancialContextSnapshot } from '@/ai/financial-context-builder';
import { buildReceiptAgentMessage } from '@/ai/receipt-extraction';
import type { AgentAction, AiProviderConfig, ChatMessage, ChatMessageAttachment, FinancialContextSnapshot, ReceiptExtractionResult } from '@/ai/types';
import { AiProviderSheet } from '@/components/ai-provider-sheet';
import {
  AssistantAttachmentSheet,
  AssistantConfirmActionsSheet,
  AssistantEmptyState,
  AssistantHeader,
  AssistantImagePreviewModal,
  AssistantMessageRow,
  AssistantPromptComposer,
  AssistantReceiptPreviewSheet,
  AssistantThreadHeaderMarker,
  AssistantTypingRow,
  isCancelled,
  messageId,
  receiptSummary,
  type StagedReceiptImage,
} from '@/components/assistant';
import { ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import { MessageScroller } from '@/components/ui';
import { useRepository } from '@/database/use-repository';
import { getAiProviderConfig, removeAiProviderConfig, saveAiProviderConfig } from '@/services/ai-provider-service';
import { useAppStore } from '@/stores/app-store';
import { showConfirm, showError, showToast } from '@/stores/feedback-store';
import { spacing, useResolvedTheme } from '@/theme';

const MAX_VOICE_SECONDS = 60;
const IMAGE_PICKER_OPTIONS = {
  mediaTypes: ['images'] as ImagePicker.MediaType[],
  allowsEditing: false,
  quality: 0.72,
  base64: true,
};

export default function AssistantScreen() {
  useResolvedTheme();
  const repository = useRepository();
  const audioRecorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const recorderState = useAudioRecorderState(audioRecorder);
  const refresh = useAppStore((state) => state.refresh);
  const revision = useAppStore((state) => state.revision);
  const { contentStyle, plainScrollPadding } = useScreenInsets();
  const safeArea = useSafeAreaInsets();
  const keyboardVisible = useKeyboardState((state) => state.isVisible);

  const [config, setConfig] = useState<AiProviderConfig | null>(null);
  const [providerSheetOpen, setProviderSheetOpen] = useState(false);
  const [providerSaving, setProviderSaving] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [asking, setAsking] = useState(false);
  const [snapshot, setSnapshot] = useState<FinancialContextSnapshot | null>(null);
  const [pendingActions, setPendingActions] = useState<AgentAction[]>([]);
  const [pendingActionMessageId, setPendingActionMessageId] = useState<string | null>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [applyingActions, setApplyingActions] = useState(false);
  const [attachmentOpen, setAttachmentOpen] = useState(false);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const [recordingStartedAt, setRecordingStartedAt] = useState<number | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [stagedReceiptImage, setStagedReceiptImage] = useState<StagedReceiptImage | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<{ extraction: ReceiptExtractionResult; imageUri: string } | null>(null);
  const [receiptPreviewOpen, setReceiptPreviewOpen] = useState(false);
  const [imagePreviewUri, setImagePreviewUri] = useState<string | null>(null);

  const composerInputRef = useRef<TextInput>(null);
  const draftRef = useRef('');
  const requestControllerRef = useRef<AbortController | null>(null);
  const applyingRef = useRef(false);
  const audioRecorderRef = useRef(audioRecorder);
  audioRecorderRef.current = audioRecorder;
  const stopVoiceRecordingRef = useRef<() => Promise<void>>(async () => undefined);

  const updateDraft = useCallback((text: string) => {
    draftRef.current = text;
    setDraft(text);
  }, []);

  const selectPromptStarter = useCallback(
    (text: string) => {
      updateDraft(text);
      requestAnimationFrame(() => composerInputRef.current?.focus());
    },
    [updateDraft],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getAiProviderConfig()
        .then((latest) => {
          if (active) setConfig(latest);
        })
        .catch(() => {
          if (active) showError('Provider AI belum terbaca', 'Buka pengaturan provider lalu coba lagi.');
        });
      return () => {
        active = false;
      };
    }, []),
  );

  const requireProviderConfig = useCallback(async () => {
    try {
      const latest = await getAiProviderConfig();
      setConfig(latest);
      if (latest) return latest;
      setProviderSheetOpen(true);
      showToast('Atur Provider AI terlebih dulu.', 'info');
    } catch {
      showError('Provider AI belum terbaca', 'Pengaturan tersimpan gagal dibaca. Coba buka Provider AI lalu simpan kembali.');
    }
    return null;
  }, []);

  const handleSaveProvider = useCallback(async (next: AiProviderConfig) => {
    setProviderSaving(true);
    try {
      await saveAiProviderConfig(next);
      setConfig(next);
      setProviderSheetOpen(false);
      showToast('Provider AI tersimpan.');
    } catch (error) {
      showError('Provider belum tersimpan', error instanceof Error ? error.message : 'Coba lagi.');
    } finally {
      setProviderSaving(false);
    }
  }, []);

  const handleRemoveProvider = useCallback(async () => {
    setProviderSaving(true);
    try {
      await removeAiProviderConfig();
      setConfig(null);
      setProviderSheetOpen(false);
      showToast('Provider AI dihapus.', 'info');
    } catch (error) {
      showError('Provider belum terhapus', error instanceof Error ? error.message : 'Coba lagi.');
    } finally {
      setProviderSaving(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    buildFinancialContextSnapshot(repository)
      .then((next) => {
        if (active) setSnapshot(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [repository, revision]);

  useEffect(
    () => () => {
      requestControllerRef.current?.abort();
      try {
        if (audioRecorderRef.current.isRecording) {
          void audioRecorderRef.current.stop().catch(() => undefined);
        }
      } catch {
        // Ignore recorder cleanup failure on unmount.
      }
      void setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
    },
    [],
  );

  useEffect(() => {
    if (!recordingStartedAt || !recorderState.isRecording) return undefined;
    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - recordingStartedAt) / 1000);
      setRecordingSeconds(elapsed);
      if (elapsed >= MAX_VOICE_SECONDS) {
        void stopVoiceRecordingRef.current();
      }
    }, 500);
    return () => clearInterval(interval);
  }, [recordingStartedAt, recorderState.isRecording]);

  // Reserve before awaiting storage so double taps cannot submit twice.
  function beginRequest() {
    if (requestControllerRef.current || applyingRef.current) return null;
    const controller = new AbortController();
    requestControllerRef.current = controller;
    return controller;
  }

  function finishRequest(controller: AbortController) {
    if (requestControllerRef.current !== controller) return;
    requestControllerRef.current = null;
    setAsking(false);
    setMediaBusy(false);
  }

  const cancelRequest = useCallback(() => {
    requestControllerRef.current?.abort();
  }, []);

  const clearChat = useCallback(() => {
    if (!messages.length && !asking) return;
    showConfirm({
      title: 'Bersihkan chat?',
      message: asking
        ? 'Jawaban yang sedang diproses akan dibatalkan, lalu chat dibersihkan.'
        : 'Riwayat chat di tab Asisten akan dikosongkan. Data finansialmu tidak ikut terhapus.',
      confirmText: 'Bersihkan',
      destructive: true,
      onConfirm: () => {
        requestControllerRef.current?.abort();
        setReceiptPreview(null);
        setReceiptPreviewOpen(false);
        setImagePreviewUri(null);
        setMessages([]);
        setPendingActions([]);
        setPendingActionMessageId(null);
        setStagedReceiptImage(null);
        setActionsOpen(false);
        showToast('Chat dibersihkan.', 'info');
      },
    });
  }, [asking, messages.length]);

  async function requestAssistantResponse(userMessage: string, controller: AbortController, providerConfig: AiProviderConfig) {
    const context = await buildFinancialContextSnapshot(repository);
    if (controller.signal.aborted) throw new Error('REQUEST_CANCELLED');
    setSnapshot(context);
    const response = await askArusAi({
      config: providerConfig,
      userMessage,
      currentDate: context.currentDate,
      financialSnapshot: context,
      recentConversation: messages.slice(-8).map(({ role, content }) => ({ role, content })),
      signal: controller.signal,
    });
    if (controller.signal.aborted) throw new Error('REQUEST_CANCELLED');
    const assistantMessageId = messageId();
    const assistantMessage: ChatMessage = {
      id: assistantMessageId,
      role: 'assistant',
      content: response.clarifyingQuestion ? `${response.message}\n\n${response.clarifyingQuestion}` : response.message,
      createdAt: new Date().toISOString(),
      confidence: response.confidence,
      proposedActions: response.proposedActions,
      proposedActionStatus: response.proposedActions.length ? 'pending' : undefined,
    };
    setMessages((current) => [...current, assistantMessage]);
    if (response.proposedActions.length) {
      setPendingActions(response.proposedActions);
      setPendingActionMessageId(assistantMessageId);
      setActionsOpen(true);
    }
  }

  function handleAssistantRequestError(error: unknown) {
    if (isCancelled(error)) {
      showToast('Pesan dibatalkan.', 'info');
      return;
    }
    const message = error instanceof Error ? error.message : 'Coba lagi.';
    showError('Asisten belum menjawab', message);
    setMessages((current) => [
      ...current,
      {
        id: messageId(),
        role: 'assistant',
        content: `Aku belum bisa menjawab karena ${message}`,
        createdAt: new Date().toISOString(),
        confidence: 'low',
      },
    ]);
  }

  async function submitToAssistant(input: {
    userMessage: string;
    displayMessage?: string;
    attachment?: ChatMessageAttachment;
  }) {
    const userMessage = input.userMessage.trim();
    const displayMessage = (input.displayMessage ?? userMessage).trim();
    if (!userMessage || asking) return;
    const controller = beginRequest();
    if (!controller) return;
    setAsking(true);
    try {
      const activeConfig = await requireProviderConfig();
      if (!activeConfig || controller.signal.aborted) return;
      if (draftRef.current === draft) updateDraft('');
      const outgoing: ChatMessage = {
        id: messageId(),
        role: 'user',
        content: displayMessage,
        attachment: input.attachment,
        createdAt: new Date().toISOString(),
      };
      setMessages((current) => [...current, outgoing]);
      await requestAssistantResponse(userMessage, controller, activeConfig);
    } catch (error) {
      if (!controller.signal.aborted) handleAssistantRequestError(error);
    } finally {
      finishRequest(controller);
    }
  }

  async function send() {
    const userMessage = draft.trim();
    if (asking || mediaBusy || recorderState.isRecording) return;
    if (stagedReceiptImage) {
      await sendStagedReceiptImage(stagedReceiptImage, userMessage);
      return;
    }
    if (!userMessage) return;
    await submitToAssistant({ userMessage });
  }

  async function sendStagedReceiptImage(image: StagedReceiptImage, instruction: string) {
    const controller = beginRequest();
    if (!controller) return;
    let extractionDone = false;
    setAsking(true);
    try {
      const activeConfig = await requireProviderConfig();
      if (!activeConfig || controller.signal.aborted) return;
      if (!activeConfig.visionModel.trim() || activeConfig.capabilities?.vision.supported === false) {
        showError('Foto belum didukung', 'Model/provider ini belum mendukung foto. Atur model vision di Provider AI.');
        return;
      }
      setMediaBusy(true);
      setStagedReceiptImage(null);
      updateDraft('');
      const outgoingId = messageId();
      const displayMessage = instruction || 'Scan foto ini ya.';
      setMessages((current) => [
        ...current,
        {
          id: outgoingId,
          role: 'user',
          content: displayMessage,
          attachment: { type: 'image', label: 'Foto siap diproses', uri: image.uri },
          createdAt: new Date().toISOString(),
        },
      ]);
      const context = await buildFinancialContextSnapshot(repository);
      if (controller.signal.aborted) throw new Error('REQUEST_CANCELLED');
      setSnapshot(context);
      const dataUrl = `data:${image.mimeType};base64,${image.base64}`;
      const extraction = await analyzeReceiptImage({
        config: activeConfig,
        currentDate: context.currentDate,
        dataUrl,
        userInstruction: instruction,
        signal: controller.signal,
      });
      if (controller.signal.aborted) throw new Error('REQUEST_CANCELLED');
      extractionDone = true;
      setReceiptPreview({ extraction, imageUri: image.uri });
      setReceiptPreviewOpen(true);
      setMessages((current) => [
        ...current.map((message) =>
          message.id === outgoingId
            ? {
              ...message,
              attachment: { type: 'image' as const, label: 'Foto struk / bukti transfer', uri: image.uri, extraction },
            }
            : message,
        ),
        {
          id: messageId(),
          role: 'assistant',
          content: receiptSummary(extraction),
          createdAt: new Date().toISOString(),
          confidence: extraction.confidence,
        },
      ]);
      await requestAssistantResponse(buildReceiptAgentMessage({ extraction, userInstruction: instruction }), controller, activeConfig);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (isCancelled(error)) {
        handleAssistantRequestError(error);
      } else {
        if (!extractionDone) {
          setStagedReceiptImage(image);
          updateDraft(instruction);
        }
        showError('Foto belum bisa diproses', error instanceof Error ? error.message : 'Coba foto ulang dengan pencahayaan lebih jelas.');
        setMessages((current) => [
          ...current,
          {
            id: messageId(),
            role: 'assistant',
            content: extractionDone
              ? 'Foto sudah terbaca dan dicatat di percakapan, tetapi analisis lanjutannya gagal. Kirim pesan lanjutan untuk mencoba lagi.'
              : 'Foto belum terbaca. Preview sudah dikembalikan ke input untuk dikirim ulang.',
            createdAt: new Date().toISOString(),
            confidence: 'low',
          },
        ]);
      }
    } finally {
      finishRequest(controller);
    }
  }

  async function startVoiceRecording() {
    if (asking || mediaBusy || recorderState.isRecording) return;
    const activeConfig = await requireProviderConfig();
    if (!activeConfig) return;
    if (!activeConfig.transcriptionModel.trim()) {
      showError('Model suara belum diatur', 'Isi model transkripsi di Provider AI.');
      return;
    }
    try {
      const status = await AudioModule.requestRecordingPermissionsAsync();
      if (!status.granted) {
        showError('Izin mikrofon ditolak', 'Aktifkan izin mikrofon supaya Arus bisa mendengar voice note kamu.');
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setRecordingStartedAt(Date.now());
      setRecordingSeconds(0);
    } catch (error) {
      await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      showError('Voice note belum bisa direkam', error instanceof Error ? error.message : 'Coba lagi.');
    }
  }

  async function cancelVoiceRecording() {
    if (!recorderState.isRecording) return;
    try {
      await audioRecorder.stop();
    } catch {
      // Recording may already be stopped by the native layer.
    } finally {
      setRecordingStartedAt(null);
      setRecordingSeconds(0);
      await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      showToast('Voice note dibatalkan.', 'info');
    }
  }

  async function stopVoiceRecording() {
    if (!recorderState.isRecording || mediaBusy) return;
    const controller = beginRequest();
    if (!controller) return;
    setMediaBusy(true);
    setTranscribingVoice(true);
    try {
      await audioRecorder.stop();
      const uri = audioRecorder.uri;
      setRecordingStartedAt(null);
      setRecordingSeconds(0);
      if (!uri) throw new Error('File voice note tidak tersedia.');
      const activeConfig = await requireProviderConfig();
      if (!activeConfig || controller.signal.aborted) return;
      const transcript = await transcribeVoiceNote({
        signal: controller.signal,
        config: activeConfig,
        uri,
        fileName: Platform.OS === 'web' ? 'arus-voice-note.webm' : 'arus-voice-note.m4a',
        mimeType: Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4',
      });
      if (controller.signal.aborted) return;
      finishRequest(controller);
      await submitToAssistant({
        userMessage: transcript,
        displayMessage: transcript,
        attachment: { type: 'voice', label: 'Voice note', transcript },
      });
    } catch (error) {
      if (!controller.signal.aborted) showError('Voice note belum dipahami', error instanceof Error ? error.message : 'Coba rekam ulang.');
    } finally {
      await setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      setTranscribingVoice(false);
      finishRequest(controller);
    }
  }

  stopVoiceRecordingRef.current = stopVoiceRecording;

  async function pickReceiptImage(source: 'camera' | 'library') {
    if (asking || mediaBusy || recorderState.isRecording || transcribingVoice) return;
    setAttachmentOpen(false);
    setMediaBusy(true);
    try {
      const activeConfig = await requireProviderConfig();
      if (!activeConfig) return;
      if (!activeConfig.visionModel.trim() || activeConfig.capabilities?.vision.supported === false) {
        showError('Foto belum didukung', 'Model/provider ini belum mendukung foto. Atur model vision di Provider AI.');
        return;
      }
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          showError('Izin kamera ditolak', 'Aktifkan izin kamera supaya Arus bisa scan struk langsung.');
          return;
        }
      }

      const result = source === 'camera'
        ? await ImagePicker.launchCameraAsync(IMAGE_PICKER_OPTIONS)
        : await ImagePicker.launchImageLibraryAsync(IMAGE_PICKER_OPTIONS);
      if (result.canceled) return;

      const asset = result.assets[0];
      if (!asset?.base64) throw new Error('Foto belum bisa dibaca sebagai base64.');
      setStagedReceiptImage({
        uri: asset.uri,
        base64: asset.base64,
        mimeType: asset.mimeType ?? 'image/jpeg',
      });
      requestAnimationFrame(() => composerInputRef.current?.focus());
    } catch (error) {
      showError('Foto belum bisa dipilih', error instanceof Error ? error.message : 'Coba pilih foto lain.');
    } finally {
      setMediaBusy(false);
    }
  }

  async function confirmActions() {
    if (!pendingActions.length || applyingRef.current || requestControllerRef.current) return;
    applyingRef.current = true;
    setApplyingActions(true);
    try {
      const count = await runAgentActions(repository, pendingActions);
      refresh();
      setActionsOpen(false);
      setMessages((current) =>
        current.map((message) =>
          message.id === pendingActionMessageId
            ? { ...message, proposedActionStatus: 'saved' }
            : message,
        ),
      );
      setPendingActions([]);
      setPendingActionMessageId(null);
      showToast(`${count} aksi AI tersimpan.`);
    } catch (error) {
      showError('Aksi belum tersimpan', error instanceof Error ? error.message : 'Periksa draft lalu coba lagi.');
    } finally {
      applyingRef.current = false;
      setApplyingActions(false);
    }
  }

  const recording = recorderState.isRecording || transcribingVoice;
  const scrollVersion = `${messages.length}:${asking}`;

  return (
    <ScreenScaffold topBlur={false}>
      <KeyboardAvoidingView enabled={Platform.OS !== 'web'} behavior="padding" style={{ flex: 1 }}>
        <View style={[contentStyle, { paddingTop: safeArea.top + spacing.xs }]}>
          <AssistantHeader
            config={config}
            messageCount={messages.length}
            asking={asking}
            onClearChat={clearChat}
            onOpenProviderSettings={() => setProviderSheetOpen(true)}
          />
        </View>

        <MessageScroller
          scrollVersion={scrollVersion}
          hasMessages={messages.length > 0}
          contentContainerStyle={[contentStyle, { flexGrow: 1, paddingTop: spacing.sm, paddingBottom: spacing.md, gap: 14 }]}
        >
          {messages.length ? (
            <View style={{ flexGrow: 1, justifyContent: 'flex-end', gap: 14 }}>
              <AssistantThreadHeaderMarker currentDate={snapshot?.currentDate} />
              {messages.map((message) => (
                <AssistantMessageRow
                  key={message.id}
                  message={message}
                  snapshot={snapshot}
                  isActivePendingMessage={message.id === pendingActionMessageId}
                  onPreviewImage={setImagePreviewUri}
                  onInspectExtraction={(attachment) => {
                    if (attachment.type !== 'image' || !attachment.extraction) return;
                    setReceiptPreview({ extraction: attachment.extraction, imageUri: attachment.uri });
                    setReceiptPreviewOpen(true);
                  }}
                  onOpenConfirmActions={() => setActionsOpen(true)}
                />
              ))}
              {asking ? <AssistantTypingRow /> : null}
            </View>
          ) : (
            <AssistantEmptyState
              config={config}
              snapshot={snapshot}
              onSelectPrompt={selectPromptStarter}
              onOpenProviderSettings={() => setProviderSheetOpen(true)}
            />
          )}
        </MessageScroller>

        <View style={{ paddingTop: spacing.xs, paddingBottom: keyboardVisible ? spacing.xs : plainScrollPadding }}>
          <View style={contentStyle}>
            <AssistantPromptComposer
              inputRef={composerInputRef}
              config={config}
              draft={draft}
              draftRef={draftRef}
              asking={asking}
              mediaBusy={mediaBusy}
              recording={recording}
              recordingSeconds={recordingSeconds}
              recordingMetering={recorderState.metering}
              stagedReceiptImage={stagedReceiptImage}
              pendingActionsCount={pendingActions.length}
              onChangeDraft={updateDraft}
              onSend={send}
              onCancelRequest={cancelRequest}
              onOpenAttachment={() => setAttachmentOpen(true)}
              onRemoveStagedImage={() => setStagedReceiptImage(null)}
              onPreviewStagedImage={setImagePreviewUri}
              onStartVoice={startVoiceRecording}
              onCancelVoice={cancelVoiceRecording}
              onStopVoice={stopVoiceRecording}
              onOpenConfirmActions={() => setActionsOpen(true)}
              onOpenProviderSettings={() => setProviderSheetOpen(true)}
            />
          </View>
        </View>
      </KeyboardAvoidingView>

      <AssistantConfirmActionsSheet
        visible={actionsOpen}
        actions={pendingActions}
        snapshot={snapshot}
        saving={applyingActions}
        onClose={() => setActionsOpen(false)}
        onConfirm={confirmActions}
      />

      <AssistantAttachmentSheet
        visible={attachmentOpen}
        onClose={() => setAttachmentOpen(false)}
        onPick={(source) => void pickReceiptImage(source)}
      />

      <AssistantReceiptPreviewSheet
        visible={receiptPreviewOpen}
        extraction={receiptPreview?.extraction ?? null}
        imageUri={receiptPreview?.imageUri ?? null}
        onClose={() => setReceiptPreviewOpen(false)}
      />

      <AssistantImagePreviewModal uri={imagePreviewUri} onClose={() => setImagePreviewUri(null)} />

      <AiProviderSheet
        visible={providerSheetOpen}
        initialConfig={config}
        saving={providerSaving}
        onClose={() => setProviderSheetOpen(false)}
        onSave={handleSaveProvider}
        onRemove={config ? handleRemoveProvider : undefined}
      />
    </ScreenScaffold>
  );
}
