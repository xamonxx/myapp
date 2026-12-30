import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

type WebStorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

type WebGlobalsLike = typeof globalThis & {
  localStorage?: WebStorageLike;
};

const WEB_PREFIX = 'arus.secure.';

export const SECURE_STORE_OPTIONS = SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY
  ? { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }
  : undefined;

function webKey(key: string) {
  return `${WEB_PREFIX}${key}`;
}

function getWebStorage(web: WebGlobalsLike = globalThis as WebGlobalsLike) {
  try {
    return web.localStorage;
  } catch {
    return undefined;
  }
}

export async function getLocalSecret(key: string) {
  if (Platform.OS === 'web') {
    const storage = getWebStorage();
    if (!storage) throw new Error('Penyimpanan lokal browser tidak tersedia.');
    return storage.getItem(webKey(key));
  }
  return SecureStore.getItemAsync(key);
}

export async function setLocalSecret(key: string, value: string) {
  if (Platform.OS === 'web') {
    const storage = getWebStorage();
    if (!storage) throw new Error('Penyimpanan lokal browser tidak tersedia.');
    try {
      storage.setItem(webKey(key), value);
    } catch {
      throw new Error('Penyimpanan lokal browser penuh atau dibatasi.');
    }
    return;
  }
  await SecureStore.setItemAsync(key, value, SECURE_STORE_OPTIONS);
}

export async function deleteLocalSecret(key: string) {
  if (Platform.OS === 'web') {
    const storage = getWebStorage();
    if (!storage) throw new Error('Penyimpanan lokal browser tidak tersedia.');
    storage.removeItem(webKey(key));
    return;
  }
  await SecureStore.deleteItemAsync(key);
}
