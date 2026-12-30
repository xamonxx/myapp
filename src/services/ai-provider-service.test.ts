import * as SecureStore from 'expo-secure-store';

import { getAiProviderConfig, removeAiProviderConfig, saveAiProviderConfig } from './ai-provider-service';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => { store.set(key, value); }),
    deleteItemAsync: jest.fn(async (key: string) => { store.delete(key); }),
  };
});

describe('ai-provider-service', () => {
  beforeEach(async () => {
    await removeAiProviderConfig();
    jest.clearAllMocks();
  });

  it('menyimpan config provider di SecureStore', async () => {
    await saveAiProviderConfig({
      baseUrl: 'https://api.example.com/v1/',
      apiKey: ' key ',
      model: ' model ',
      chatModel: ' model ',
      transcriptionModel: ' whisper ',
      visionModel: ' vision ',
    });

    await expect(getAiProviderConfig()).resolves.toEqual({
      baseUrl: 'https://api.example.com/v1',
      apiKey: 'key',
      model: 'model',
      chatModel: 'model',
      transcriptionModel: 'whisper',
      visionModel: 'vision',
      capabilities: undefined,
    });
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(expect.any(String), expect.stringContaining('api.example.com'), expect.objectContaining({
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }));
  });

  it('menolak config kosong', async () => {
    await expect(saveAiProviderConfig({ baseUrl: '', apiKey: 'x', model: 'm' })).rejects.toThrow('wajib diisi');
  });

  it('memigrasikan config lama satu model ke chatModel', async () => {
    await saveAiProviderConfig({ baseUrl: 'https://api.example.com/v1', apiKey: 'key', model: 'gpt-old' });

    await expect(getAiProviderConfig()).resolves.toMatchObject({
      model: 'gpt-old',
      chatModel: 'gpt-old',
      transcriptionModel: 'whisper-1',
      visionModel: 'gpt-old',
    });
  });
});
