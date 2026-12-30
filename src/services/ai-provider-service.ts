import type { AiProviderConfig } from '@/ai/types';
import { deleteLocalSecret, getLocalSecret, setLocalSecret } from '@/services/device-secure-store';

const PROVIDER_KEY = 'arus.ai.provider.v1';
const DEFAULT_TRANSCRIPTION_MODEL = 'whisper-1';

function normalizeBaseUrl(value: string) {
  return value.trim().replace(/\/+$/, '');
}

function normalizeModel(value: string | undefined | null) {
  return value?.trim() ?? '';
}

function compactCapabilities(capabilities: AiProviderConfig['capabilities']) {
  if (!capabilities) return undefined;
  const trimMsg = (msg: string) => (msg.length > 140 ? `${msg.slice(0, 137)}...` : msg);
  return {
    checkedAt: capabilities.checkedAt,
    chat: { supported: capabilities.chat.supported, message: trimMsg(capabilities.chat.message) },
    transcription: { supported: capabilities.transcription.supported, message: trimMsg(capabilities.transcription.message) },
    vision: { supported: capabilities.vision.supported, message: trimMsg(capabilities.vision.message) },
  };
}

export async function getAiProviderConfig(): Promise<AiProviderConfig | null> {
  const raw = await getLocalSecret(PROVIDER_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AiProviderConfig>;
    const baseUrl = typeof parsed.baseUrl === 'string' ? normalizeBaseUrl(parsed.baseUrl) : '';
    const apiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '';
    const chatModel = normalizeModel(parsed.chatModel || parsed.model);
    if (!baseUrl || !apiKey || !chatModel) return null;
    const hasExplicitTranscription = typeof parsed.transcriptionModel === 'string';
    const hasExplicitVision = typeof parsed.visionModel === 'string';
    return {
      baseUrl,
      apiKey,
      model: chatModel,
      chatModel,
      transcriptionModel: hasExplicitTranscription
        ? normalizeModel(parsed.transcriptionModel)
        : DEFAULT_TRANSCRIPTION_MODEL,
      visionModel: hasExplicitVision
        ? normalizeModel(parsed.visionModel)
        : chatModel,
      capabilities: parsed.capabilities,
    };
  } catch {
    return null;
  }
}

export async function saveAiProviderConfig(config: Pick<AiProviderConfig, 'baseUrl' | 'apiKey'> & Partial<AiProviderConfig>) {
  const chatModel = normalizeModel(config.chatModel || config.model);
  const baseUrl = normalizeBaseUrl(config.baseUrl);
  const apiKey = config.apiKey.trim();
  if (!baseUrl || !apiKey || !chatModel) {
    throw new Error('Base URL, API key, dan model chat wajib diisi.');
  }
  if (!/^https?:\/\/.+/i.test(baseUrl)) {
    throw new Error('Base URL harus diawali http:// atau https://.');
  }

  const next = {
    baseUrl,
    apiKey,
    model: chatModel,
    chatModel,
    transcriptionModel:
      config.transcriptionModel === undefined
        ? DEFAULT_TRANSCRIPTION_MODEL
        : normalizeModel(config.transcriptionModel),
    visionModel:
      config.visionModel === undefined
        ? chatModel
        : normalizeModel(config.visionModel),
    capabilities: compactCapabilities(config.capabilities),
  };
  await setLocalSecret(PROVIDER_KEY, JSON.stringify(next));
}

export async function removeAiProviderConfig() {
  await deleteLocalSecret(PROVIDER_KEY);
}
