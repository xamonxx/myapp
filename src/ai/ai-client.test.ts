import { analyzeReceiptImage, askArusAi, checkProviderCapabilities, transcribeVoiceNote } from './ai-client';
import type { AiProviderConfig, FinancialContextSnapshot } from './types';

jest.mock('expo/fetch', () => ({
  fetch: (...args: Parameters<typeof fetch>) => global.fetch(...args),
}));

jest.mock('expo-file-system', () => ({
  File: class MockFile extends Blob {
    uri: string;
    name: string;

    constructor(uri: string) {
      super(['voice'], { type: 'audio/mp4' });
      this.uri = uri;
      this.name = uri.split('/').pop() || 'voice.m4a';
    }
  },
}));

const config: AiProviderConfig = {
  baseUrl: 'https://api.example.com/v1',
  apiKey: 'secret',
  model: 'legacy-model',
  chatModel: 'chat-model',
  transcriptionModel: 'voice-model',
  visionModel: 'vision-model',
};

const snapshot = {
  currency: 'IDR',
  currentDate: '2026-09-14',
  dashboard: { availableBalance: 100000, totalBalance: 100000, monthlyIncome: 0, monthlyExpense: 0, netCashflow: 0, activeDebt: 0, receivable: 0, savingsAllocated: 0, recentTransactions: [] },
  budgetHealth: { status: 'OK', title: 'Aman', detail: 'Cukup', daysLeft: 7 },
  insights: { month: '2026-09', income: 0, expense: 0, previousExpense: 0, categories: [], largestTransaction: null, debtBurden: 0, daysElapsed: 14, daysInMonth: 30, previous: null },
  accounts: [],
  categories: [],
  recentTransactions: [],
  debts: [],
  receivables: [],
  savingsGoals: [],
  transferRecipients: [],
} as unknown as FinancialContextSnapshot;

function providerResponse(content: string, ok = true, status = 200) {
  return {
    ok,
    status,
    json: jest.fn(async () => ok ? { choices: [{ message: { content } }] } : { error: { message: content } }),
  } as unknown as Response;
}

describe('ai-client multimodal', () => {
  beforeEach(() => {
    global.fetch = jest.fn();
  });

  it('memakai chatModel untuk chat completion', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce(providerResponse(JSON.stringify({
      message: 'Siap.',
      confidence: 'high',
      needsConfirmation: false,
      proposedActions: [],
      clarifyingQuestion: null,
    })));

    await askArusAi({
      config,
      userMessage: 'Saldo saya?',
      currentDate: '2026-09-14',
      financialSnapshot: snapshot,
      recentConversation: [],
    });

    expect(global.fetch).toHaveBeenCalledWith('https://api.example.com/v1/chat/completions', expect.objectContaining({
      body: expect.stringContaining('"model":"chat-model"'),
    }));
  });

  it('mengirim voice note ke endpoint audio transcriptions', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: jest.fn(async () => ({ text: 'catat makan 35000 dari BCA' })),
    });

    await expect(transcribeVoiceNote({ config, uri: 'file:///voice.m4a' })).resolves.toBe('catat makan 35000 dari BCA');
    expect(global.fetch).toHaveBeenCalledWith('https://api.example.com/v1/audio/transcriptions', expect.objectContaining({
      method: 'POST',
      headers: { Authorization: 'Bearer secret' },
    }));
  });

  it('mempertahankan timeout sampai isi respons transkripsi selesai dibaca', async () => {
    jest.useFakeTimers();
    try {
      (global.fetch as jest.Mock).mockImplementationOnce((_url, { signal }) => ({
        ok: true,
        json: () => new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
      }));
      const pending = expect(transcribeVoiceNote({ config, uri: 'file:///voice.m4a' })).rejects.toThrow('timeout');
      await jest.advanceTimersByTimeAsync(45_000);
      await pending;
    } finally {
      jest.useRealTimers();
    }
  });

  it('menjelaskan kegagalan jaringan endpoint transkripsi', async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network request failed'));

    await expect(transcribeVoiceNote({ config, uri: 'file:///voice.m4a' }))
      .rejects.toThrow('pastikan provider menyediakan /audio/transcriptions');
  });

  it('memvalidasi hasil vision dari chat completion multimodal', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce(providerResponse(JSON.stringify({
      documentType: 'receipt',
      merchantName: 'Toko',
      transactionDate: '2026-09-14',
      totalAmount: 50000,
      subtotalAmount: null,
      taxAmount: null,
      serviceFeeAmount: null,
      discountAmount: null,
      transferFeeAmount: null,
      sourceAccountHint: 'DANA',
      destinationName: null,
      destinationBank: null,
      destinationAccountNumber: null,
      paymentMethodHint: 'DANA',
      items: [],
      confidence: 'medium',
      warnings: [],
    })));

    await expect(analyzeReceiptImage({
      config,
      currentDate: '2026-09-14',
      dataUrl: 'data:image/jpeg;base64,abc',
    })).resolves.toMatchObject({ documentType: 'receipt', totalAmount: 50000 });
    expect(global.fetch).toHaveBeenCalledWith('https://api.example.com/v1/chat/completions', expect.objectContaining({
      body: expect.stringContaining('"model":"vision-model"'),
    }));
  });

  it('mengembalikan status unsupported saat capability check gagal', async () => {
    (global.fetch as jest.Mock)
      .mockResolvedValueOnce(providerResponse('OK'))
      .mockResolvedValueOnce({ ok: false, status: 404, json: jest.fn(async () => ({ error: { message: 'not found' } })) })
      .mockResolvedValueOnce(providerResponse('vision unavailable', false, 400));

    const result = await checkProviderCapabilities(config);

    expect(result.chat.supported).toBe(true);
    expect(result.transcription.supported).toBe(false);
    expect(result.vision.supported).toBe(false);
  });
});
