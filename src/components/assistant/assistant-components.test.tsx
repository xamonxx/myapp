import { createRef } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Modal, Text, TextInput } from 'react-native';
import renderer, { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import type { AiProviderConfig, ChatMessage } from '@/ai/types';
import { PressableScale } from '@/components/pressable-scale';
import {
  AssistantEmptyState,
  AssistantHeader,
  AssistantImagePreviewModal,
  AssistantMessageRow,
  AssistantPromptComposer,
  confidenceLabel,
  formatDuration,
  receiptDocumentLabel,
  receiptSummary,
} from './index';

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 24, bottom: 24, left: 0, right: 0 }) }));

function findByLabel(tree: ReactTestRenderer, label: string): ReactTestInstance {
  const match = tree.root.findAllByType(PressableScale).find((node: ReactTestInstance) => node.props.accessibilityLabel === label);
  if (!match) throw new Error(`Element not found for accessibilityLabel="${label}"`);
  return match;
}

const sampleConfig: AiProviderConfig = {
  baseUrl: 'https://api.openai.com/v1',
  apiKey: 'sk-test',
  model: 'gpt-4.1-mini',
  chatModel: 'gpt-4.1-mini',
  transcriptionModel: 'whisper-1',
  visionModel: 'gpt-4.1-mini',
};

describe('Assistant components (shadcn/ui)', () => {
  let tree: ReactTestRenderer;
  afterEach(() => act(() => tree?.unmount()));

  it('menempatkan tombol tutup pratinjau dan area sentuh di dalam root modal', async () => {
    const onClose = jest.fn();
    act(() => { tree = renderer.create(<AssistantImagePreviewModal uri="file:///receipt.jpg" onClose={onClose} />); });
    const root = tree.root.findByType(Modal).findByType(GestureHandlerRootView);
    const close = root.findByType(PressableScale);
    expect(close.props.containerStyle).toMatchObject({ position: 'absolute' });
    await act(async () => { await close.props.onPress(); });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('helper formatting berjalan deterministik', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(65)).toBe('01:05');
    expect(confidenceLabel('high')).toBe('Yakin');
    expect(confidenceLabel('low')).toBe('Perlu cek');
    expect(receiptDocumentLabel('transfer_proof')).toBe('Bukti transfer');

    const md = receiptSummary({
      documentType: 'receipt',
      merchantName: 'Kopi Kenangan',
      destinationName: null,
      transactionDate: '2026-12-30',
      totalAmount: 35000,
      subtotalAmount: 35000,
      taxAmount: null,
      serviceFeeAmount: null,
      discountAmount: null,
      transferFeeAmount: null,
      sourceAccountHint: 'BCA',
      destinationBank: null,
      destinationAccountNumber: null,
      paymentMethodHint: null,
      confidence: 'high',
      items: [],
      warnings: ['Cek pajak'],
    });
    expect(md).toContain('Kopi Kenangan');
    expect(md).toContain('Rp 35.000');
    expect(md).toContain('Cek pajak');
  });

  it('AssistantHeader menampilkan badge model dan menonaktifkan clear saat chat kosong', () => {
    const onClear = jest.fn();
    const onOpenSettings = jest.fn();
    act(() => {
      tree = renderer.create(
        <AssistantHeader
          config={sampleConfig}
          messageCount={0}
          asking={false}
          onClearChat={onClear}
          onOpenProviderSettings={onOpenSettings}
        />,
      );
    });

    const clearBtn = findByLabel(tree, 'Bersihkan chat');
    expect(clearBtn.props.disabled).toBe(true);

    const texts = tree.root.findAllByType(Text).map((node) => node.props.children).flat();
    expect(texts).toContain('gpt-4.1-mini');

    act(() => findByLabel(tree, 'Pengaturan Provider AI').props.onPress());
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('AssistantEmptyState menampilkan CTA Atur Provider AI jika belum ada config dan prompt suggestions', () => {
    const onSelectPrompt = jest.fn();
    const onOpenSettings = jest.fn();
    act(() => {
      tree = renderer.create(
        <AssistantEmptyState
          config={null}
          snapshot={null}
          onSelectPrompt={onSelectPrompt}
          onOpenProviderSettings={onOpenSettings}
        />,
      );
    });

    act(() => findByLabel(tree, 'List kan saldo saya').props.onPress());
    expect(onSelectPrompt).toHaveBeenCalledWith('List kan saldo saya');

    const setupButtons = tree.root.findAllByType(Text).filter((node) => node.props.children === 'Atur Provider AI');
    expect(setupButtons.length).toBeGreaterThan(0);
  });

  it('AssistantPromptComposer mengelola status send, stop, lampiran foto, dan mode transkrip voice', () => {
    const inputRef = createRef<TextInput>();
    const draftRef = { current: '' };
    const onSend = jest.fn(async () => undefined);
    const onCancel = jest.fn();

    act(() => {
      tree = renderer.create(
        <AssistantPromptComposer
          inputRef={inputRef}
          config={sampleConfig}
          draft=""
          draftRef={draftRef}
          asking={false}
          mediaBusy={false}
          recording={false}
          recordingSeconds={0}
          stagedReceiptImage={null}
          pendingActionsCount={0}
          onChangeDraft={() => undefined}
          onSend={onSend}
          onCancelRequest={onCancel}
          onOpenAttachment={() => undefined}
          onRemoveStagedImage={() => undefined}
          onPreviewStagedImage={() => undefined}
          onStartVoice={() => undefined}
          onCancelVoice={() => undefined}
          onStopVoice={() => undefined}
          onOpenConfirmActions={() => undefined}
          onOpenProviderSettings={() => undefined}
        />,
      );
    });

    expect(findByLabel(tree, 'Kirim pesan').props.disabled).toBe(true);
    expect(tree.root.findByType(TextInput).props.submitBehavior).toBe('newline');

    draftRef.current = 'Cek saldo BCA\nSekarang';
    act(() => {
      tree.update(
        <AssistantPromptComposer
          inputRef={inputRef}
          config={sampleConfig}
          draft={draftRef.current}
          draftRef={draftRef}
          asking={false}
          mediaBusy={false}
          recording={false}
          recordingSeconds={0}
          stagedReceiptImage={{ uri: 'file:///struk.jpg', base64: 'abc', mimeType: 'image/jpeg' }}
          pendingActionsCount={2}
          onChangeDraft={() => undefined}
          onSend={onSend}
          onCancelRequest={onCancel}
          onOpenAttachment={() => undefined}
          onRemoveStagedImage={() => undefined}
          onPreviewStagedImage={() => undefined}
          onStartVoice={() => undefined}
          onCancelVoice={() => undefined}
          onStopVoice={() => undefined}
          onOpenConfirmActions={() => undefined}
          onOpenProviderSettings={() => undefined}
        />,
      );
    });

    expect(findByLabel(tree, 'Kirim pesan').props.disabled).toBe(false);
    expect(findByLabel(tree, 'Hapus foto')).toBeTruthy();

    act(() => {
      tree.update(
        <AssistantPromptComposer
          inputRef={inputRef}
          config={sampleConfig}
          draft=""
          draftRef={{ current: '' }}
          asking
          mediaBusy={false}
          recording={false}
          recordingSeconds={0}
          stagedReceiptImage={null}
          pendingActionsCount={0}
          onChangeDraft={() => undefined}
          onSend={onSend}
          onCancelRequest={onCancel}
          onOpenAttachment={() => undefined}
          onRemoveStagedImage={() => undefined}
          onPreviewStagedImage={() => undefined}
          onStartVoice={() => undefined}
          onCancelVoice={() => undefined}
          onStopVoice={() => undefined}
          onOpenConfirmActions={() => undefined}
          onOpenProviderSettings={() => undefined}
        />,
      );
    });

    const stopBtn = findByLabel(tree, 'Batalkan pesan');
    expect(stopBtn.props.disabled).toBe(false);
    act(() => stopBtn.props.onPress());
    expect(onCancel).toHaveBeenCalledTimes(1);

    act(() => {
      tree.update(
        <AssistantPromptComposer
          inputRef={inputRef}
          config={sampleConfig}
          draft=""
          draftRef={{ current: '' }}
          asking={false}
          mediaBusy
          recording
          recordingSeconds={4}
          stagedReceiptImage={null}
          pendingActionsCount={0}
          onChangeDraft={() => undefined}
          onSend={onSend}
          onCancelRequest={onCancel}
          onOpenAttachment={() => undefined}
          onRemoveStagedImage={() => undefined}
          onPreviewStagedImage={() => undefined}
          onStartVoice={() => undefined}
          onCancelVoice={() => undefined}
          onStopVoice={() => undefined}
          onOpenConfirmActions={() => undefined}
          onOpenProviderSettings={() => undefined}
        />,
      );
    });

    const statusTexts = tree.root.findAllByType(Text).map((node) => node.props.children).flat();
    expect(statusTexts).toContain('Transkrip...');
  });

  it('AssistantMessageRow merender markdown table & Trace aksi pending', () => {
    const onOpenConfirm = jest.fn();
    const message: ChatMessage = {
      id: 'm1',
      role: 'assistant',
      content: '### Ringkasan\n\n| Akun | Saldo |\n| --- | --- |\n| BCA | Rp 4.500.000 |',
      createdAt: '2026-12-30T10:00:00.000Z',
      confidence: 'medium',
      proposedActionStatus: 'pending',
      proposedActions: [
        {
          type: 'create_transaction',
          transactionType: 'EXPENSE',
          amount: 25000,
          accountId: 'acc-1',
          categoryId: 'cat-1',
          date: '2026-12-30',
          note: 'Kopi',
        },
      ],
    };

    act(() => {
      tree = renderer.create(
        <AssistantMessageRow
          message={message}
          snapshot={null}
          isActivePendingMessage
          onOpenConfirmActions={onOpenConfirm}
        />,
      );
    });

    const allTexts = tree.root.findAllByType(Text).map((node) => node.props.children).flat();
    expect(allTexts).toContain('Ringkasan');
    expect(allTexts).toContain('Rp 4.500.000');
    expect(allTexts).toContain('Cukup yakin');
  });
});
