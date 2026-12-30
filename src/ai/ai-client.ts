import { fetch as expoFetch } from 'expo/fetch';
import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { AVAILABLE_AGENT_ACTIONS, parseAiChatResponse } from './agent-contract';
import { buildReceiptExtractionPrompt, parseReceiptExtractionResponse } from './receipt-extraction';
import { buildSystemPrompt } from './system-prompt';
import type {
  AiCapabilityName,
  AiCapabilityStatus,
  AiChatResponse,
  AiProviderConfig,
  ChatMessage,
  FinancialContextSnapshot,
  ReceiptExtractionResult,
} from './types';

type ChatCompletionResponse = {
  choices?: { message?: { content?: string | null } }[];
  error?: { message?: string };
};

type TranscriptionResponse = {
  text?: string;
  error?: { message?: string };
};

function joinEndpoint(baseUrl: string, suffix: string) {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  const queryIndex = trimmed.indexOf('?');
  const base = queryIndex >= 0 ? trimmed.slice(0, queryIndex) : trimmed;
  const query = queryIndex >= 0 ? trimmed.slice(queryIndex) : '';
  const cleanBase = base.replace(/\/+$/, '');
  return { cleanBase, query };
}

function completionsUrl(baseUrl: string) {
  const { cleanBase, query } = joinEndpoint(baseUrl, '/chat/completions');
  const path = cleanBase.endsWith('/chat/completions') ? cleanBase : `${cleanBase}/chat/completions`;
  return `${path}${query}`;
}

function transcriptionsUrl(baseUrl: string) {
  const { cleanBase, query } = joinEndpoint(baseUrl, '/audio/transcriptions');
  if (cleanBase.endsWith('/audio/transcriptions')) return `${cleanBase}${query}`;
  if (cleanBase.endsWith('/chat/completions')) {
    return `${cleanBase.replace(/\/chat\/completions$/, '')}/audio/transcriptions${query}`;
  }
  return `${cleanBase}/audio/transcriptions${query}`;
}

export function getChatModel(config: AiProviderConfig) {
  return (config.chatModel || config.model || '').trim();
}

export function getTranscriptionModel(config: AiProviderConfig) {
  return (config.transcriptionModel ?? '').trim();
}

export function getVisionModel(config: AiProviderConfig) {
  return (config.visionModel ?? '').trim();
}

async function readJsonResponse<T>(response: Response) {
  try {
    return await response.json() as T | null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

function mergeSignals(signal?: AbortSignal, timeoutMs = 15_000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('Koneksi ke provider AI timeout.')), timeoutMs);
  const onAbort = () => controller.abort(signal?.reason);
  if (signal) {
    if (signal.aborted) controller.abort(signal.reason);
    else signal.addEventListener('abort', onAbort, { once: true });
  }
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
  };
}

function transcriptionNetworkError(error: unknown) {
  if (error instanceof Error && /network request failed|failed to fetch|network error/i.test(error.message)) {
    return new Error('Endpoint transkripsi tidak dapat dihubungi. Periksa jaringan dan pastikan provider menyediakan /audio/transcriptions.');
  }
  return error;
}

async function postTranscription(input: {
  config: AiProviderConfig;
  model: string;
  uri: string;
  fileName: string;
  mimeType: string;
  signal?: AbortSignal;
}) {
  const form = new FormData();
  form.append('model', input.model);
  form.append('language', 'id');

  if (Platform.OS === 'web') {
    const source = await fetch(input.uri, { signal: input.signal });
    if (!source.ok) throw new Error('File rekaman suara tidak dapat dibaca.');
    const rawBlob = await source.blob();
    const typedBlob = rawBlob.type ? rawBlob : new Blob([rawBlob], { type: input.mimeType });
    form.append('file', typedBlob, input.fileName);
  } else {
    // Di React Native (Android/iOS), `expo-file-system` File mengimplementasikan antarmuka
    // upload untuk `expo/fetch` FormData meski `instanceof Blob` bernilai false.
    const file = new File(input.uri);
    form.append('file', file as unknown as Blob, input.fileName);
  }

  return expoFetch(transcriptionsUrl(input.config.baseUrl), {
    method: 'POST',
    signal: input.signal,
    headers: { Authorization: `Bearer ${input.config.apiKey}` },
    body: form,
  });
}

export async function askArusAi(input: {
  config: AiProviderConfig;
  userMessage: string;
  currentDate: string;
  financialSnapshot: FinancialContextSnapshot;
  recentConversation: Pick<ChatMessage, 'role' | 'content'>[];
  signal?: AbortSignal;
}): Promise<AiChatResponse> {
  const model = getChatModel(input.config);
  if (!model) throw new Error('Model chat belum diatur. Buka Pengaturan > Provider AI.');

  const systemPrompt = buildSystemPrompt({
    currentDate: input.currentDate,
    userMessage: input.userMessage,
    financialSnapshot: input.financialSnapshot,
    availableActions: AVAILABLE_AGENT_ACTIONS,
    recentConversation: input.recentConversation,
  });

  const req = mergeSignals(input.signal, 35_000);
  try {
    const response = await fetch(completionsUrl(input.config.baseUrl), {
      method: 'POST',
      signal: req.signal,
      headers: {
        Authorization: `Bearer ${input.config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: input.userMessage },
        ],
      }),
    });

    const payload = await readJsonResponse<ChatCompletionResponse>(response);
    if (!response.ok) {
      throw new Error(payload?.error?.message || `Provider AI menolak request (${response.status}).`);
    }
    const content = payload?.choices?.[0]?.message?.content;
    if (!content) throw new Error('Provider AI tidak mengirim jawaban.');
    return parseAiChatResponse(content);
  } finally {
    req.cleanup();
  }
}

export async function transcribeVoiceNote(input: {
  config: AiProviderConfig;
  uri: string;
  fileName?: string;
  mimeType?: string;
  signal?: AbortSignal;
}) {
  const model = getTranscriptionModel(input.config);
  if (!model) throw new Error('Model transkripsi belum diatur. Buka Pengaturan > Provider AI.');

  const req = mergeSignals(input.signal, 45_000);
  try {
    const response = await postTranscription({
      config: input.config,
      model,
      uri: input.uri,
      fileName: input.fileName ?? 'arus-voice-note.m4a',
      mimeType: input.mimeType ?? 'audio/mp4',
      signal: req.signal,
    });
    const payload = await readJsonResponse<TranscriptionResponse>(response);
    if (!response.ok) {
      throw new Error(payload?.error?.message || `Provider AI belum mendukung transkripsi suara (${response.status}).`);
    }
    const text = payload?.text?.trim();
    if (!text) throw new Error('Provider AI tidak mengirim transkrip suara.');
    return text;
  } catch (error) {
    if (req.signal.aborted && !input.signal?.aborted) throw new Error('Koneksi ke provider AI timeout.');
    throw transcriptionNetworkError(error);
  } finally {
    req.cleanup();
  }
}

export async function analyzeReceiptImage(input: {
  config: AiProviderConfig;
  currentDate: string;
  dataUrl: string;
  userInstruction?: string;
  signal?: AbortSignal;
}): Promise<ReceiptExtractionResult> {
  const model = getVisionModel(input.config);
  if (!model) throw new Error('Model vision belum diatur. Buka Pengaturan > Provider AI.');

  const req = mergeSignals(input.signal, 40_000);
  try {
    const response = await fetch(completionsUrl(input.config.baseUrl), {
      method: 'POST',
      signal: req.signal,
      headers: {
        Authorization: `Bearer ${input.config.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          { role: 'system', content: buildReceiptExtractionPrompt(input.currentDate) },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: input.userInstruction?.trim()
                  ? `Analisis foto ini. Instruksi user: ${input.userInstruction.trim()}`
                  : 'Analisis foto ini sebagai dokumen finansial.',
              },
              { type: 'image_url', image_url: { url: input.dataUrl, detail: 'high' } },
            ],
          },
        ],
      }),
    });

    const payload = await readJsonResponse<ChatCompletionResponse>(response);
    if (!response.ok) {
      throw new Error(payload?.error?.message || `Provider AI belum mendukung analisis foto (${response.status}).`);
    }
    const content = payload?.choices?.[0]?.message?.content;
    if (!content) throw new Error('Provider AI tidak mengirim hasil scan foto.');
    return parseReceiptExtractionResponse(content);
  } finally {
    req.cleanup();
  }
}

async function capabilityResult(name: AiCapabilityName, check: () => Promise<void>): Promise<AiCapabilityStatus> {
  try {
    await check();
    return { supported: true, message: `${name} siap dipakai.` };
  } catch (error) {
    return {
      supported: false,
      message: error instanceof Error ? error.message : `${name} belum didukung provider ini.`,
    };
  }
}

export async function checkProviderCapabilities(config: AiProviderConfig, signal?: AbortSignal) {
  const checkedAt = new Date().toISOString();
  const chat = await capabilityResult('chat', async () => {
    const model = getChatModel(config);
    if (!model) throw new Error('Model chat belum diatur.');
    const req = mergeSignals(signal);
    try {
      const response = await fetch(completionsUrl(config.baseUrl), {
        method: 'POST',
        signal: req.signal,
        headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: 8,
          messages: [{ role: 'user', content: 'Balas hanya: OK' }],
        }),
      });
      const payload = await readJsonResponse<ChatCompletionResponse>(response);
      if (!response.ok) throw new Error(payload?.error?.message || `Chat gagal (${response.status}).`);
      if (!payload?.choices?.[0]?.message?.content?.trim()) throw new Error('Respons Chat tidak valid.');
    } finally {
      req.cleanup();
    }
  });

  const transcription = await capabilityResult('transcription', async () => {
    const model = getTranscriptionModel(config);
    if (!model) throw new Error('Model transkripsi belum diatur.');
    const form = new FormData();
    form.append('model', model);
    form.append('language', 'id');
    const req = mergeSignals(signal);
    let response: Response;
    try {
      // Probe tanpa file sengaja: respons validasi HTTP membuktikan endpoint ada,
      // tanpa mengandalkan Blob kosong yang gagal dikirim oleh Android.
      response = await expoFetch(transcriptionsUrl(config.baseUrl), {
        method: 'POST',
        signal: req.signal,
        headers: { Authorization: `Bearer ${config.apiKey}` },
        body: form,
      });
      const payload = await readJsonResponse<TranscriptionResponse>(response);
      const providerMessage = payload?.error?.message ?? '';
      if (response.status === 404 || response.status === 405) {
        throw new Error(providerMessage || 'Endpoint audio transcription tidak tersedia.');
      }
      if (response.status === 401 || response.status === 403) {
        throw new Error(providerMessage || 'API key ditolak untuk transcription.');
      }
      if (response.status >= 500) {
        throw new Error(providerMessage || `Server transkripsi bermasalah (${response.status}).`);
      }
      const missingFileOnly =
        (response.status === 400 || response.status === 422)
        && /\b(file|multipart|upload|audio|missing|required)\b/i.test(providerMessage)
        && !/\b(api.?key|unauthorized|forbidden|invalid.*model|does not support)\b/i.test(providerMessage);
      if (!response.ok && !missingFileOnly) {
        throw new Error(providerMessage || `Transkripsi gagal (${response.status}).`);
      }
    } catch (error) {
      throw transcriptionNetworkError(error);
    } finally {
      req.cleanup();
    }
  });

  const vision = await capabilityResult('vision', async () => {
    const model = getVisionModel(config);
    if (!model) throw new Error('Model vision belum diatur.');
    const req = mergeSignals(signal);
    try {
      const response = await fetch(completionsUrl(config.baseUrl), {
        method: 'POST',
        signal: req.signal,
        headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          temperature: 0,
          max_tokens: 8,
          messages: [{
            role: 'user',
            content: [
              { type: 'text', text: 'Balas hanya: OK' },
              { type: 'image_url', image_url: { url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=' } },
            ],
          }],
        }),
      });
      const payload = await readJsonResponse<ChatCompletionResponse>(response);
      if (!response.ok) throw new Error(payload?.error?.message || `Vision gagal (${response.status}).`);
      if (!payload?.choices?.[0]?.message?.content?.trim()) throw new Error('Respons Vision tidak valid.');
    } finally {
      req.cleanup();
    }
  });

  return { checkedAt, chat, transcription, vision };
}
