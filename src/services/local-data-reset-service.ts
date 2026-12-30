import { Platform } from 'react-native';
import * as SQLite from 'expo-sqlite';

import { removePin } from '@/security/pin-service';
import { removeAiProviderConfig } from '@/services/ai-provider-service';

export const DEFAULT_DATABASE_NAME = 'arus.db';

type WebStorageLike = {
  length: number;
  key(index: number): string | null;
  removeItem(key: string): void;
};

type IndexedDbDeleteRequestLike = {
  error?: unknown;
  onblocked: ((event?: unknown) => void) | null;
  onerror: ((event?: unknown) => void) | null;
  onsuccess: ((event?: unknown) => void) | null;
};

type IndexedDbLike = {
  databases?: () => Promise<{ name?: string | null }[]>;
  deleteDatabase?: (name: string) => IndexedDbDeleteRequestLike;
};

type WebSessionStorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

type WebLocksLike = {
  request?: (
    name: string,
    options: { signal?: AbortSignal },
    callback: () => Promise<void>,
  ) => Promise<void>;
};

type WebBroadcastMessageEventLike = {
  data?: unknown;
};

type WebBroadcastChannelLike = {
  postMessage: (message: unknown) => void;
  addEventListener: (type: 'message', listener: (event: WebBroadcastMessageEventLike) => void) => void;
  removeEventListener: (type: 'message', listener: (event: WebBroadcastMessageEventLike) => void) => void;
  close: () => void;
};

export type WebGlobalsLike = typeof globalThis & {
  indexedDB?: IndexedDbLike;
  localStorage?: WebStorageLike;
  sessionStorage?: WebSessionStorageLike;
  BroadcastChannel?: new (name: string) => WebBroadcastChannelLike;
  location?: { reload?: () => void };
  navigator?: {
    locks?: WebLocksLike;
    storage?: {
      getDirectory?: () => Promise<{
        removeEntry?: (name: string, options?: { recursive?: boolean }) => Promise<void>;
      }>;
    };
  };
};

type ResetOptions = {
  platform?: string;
  web?: WebGlobalsLike;
};

const WEB_SQLITE_LOCK_NAME = 'arus.sqlite.opfs.v1';
const WEB_SQLITE_CHANNEL_NAME = 'arus.sqlite.coordinator.v1';
const WEB_SQLITE_STANDBY_KEY = 'arus.web_sqlite_standby';
const WEB_SQLITE_RELOAD_KEY = 'arus.web_sqlite_reload_state';
const WEB_SQLITE_RELOAD_WINDOW_MS = 15_000;
const MAX_AUTO_RELOADS_IN_WINDOW = 1;

function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function isWebSqliteVfsError(error: unknown) {
  return getErrorMessage(error).toLowerCase().includes('invalid vfs state');
}

export function isWebSqliteAccessHandleError(error: unknown) {
  const message = getErrorMessage(error).toLowerCase();
  return (
    message.includes('createsyncaccesshandle') ||
    message.includes('access handles cannot be created') ||
    message.includes('tab arus lain')
  );
}

export function shouldReloadForDatabaseRetry(error: unknown, platform = Platform.OS) {
  return platform === 'web' && (isWebSqliteVfsError(error) || isWebSqliteAccessHandleError(error));
}

export function reloadWebApp(web: WebGlobalsLike = globalThis as WebGlobalsLike) {
  web.location?.reload?.();
}

export function clearWebSqliteReloadGuard(web: WebGlobalsLike = globalThis as WebGlobalsLike) {
  try {
    web.sessionStorage?.removeItem?.(WEB_SQLITE_RELOAD_KEY);
  } catch {
    // Abaikan jika sessionStorage tidak tersedia.
  }
}

export function consumeWebSqliteAutoReloadBudget(
  web: WebGlobalsLike = globalThis as WebGlobalsLike,
  now = Date.now(),
): boolean {
  try {
    const storage = web.sessionStorage;
    if (!storage) return false;
    const raw = storage.getItem(WEB_SQLITE_RELOAD_KEY);
    let count = 0;
    let firstAt = now;
    if (raw) {
      const parsed = JSON.parse(raw) as { count?: number; firstAt?: number };
      if (typeof parsed.firstAt === 'number' && now - parsed.firstAt < WEB_SQLITE_RELOAD_WINDOW_MS) {
        count = typeof parsed.count === 'number' ? parsed.count : 0;
        firstAt = parsed.firstAt;
      }
    }
    if (count >= MAX_AUTO_RELOADS_IN_WINDOW) return false;
    storage.setItem(WEB_SQLITE_RELOAD_KEY, JSON.stringify({ count: count + 1, firstAt }));
    return true;
  } catch {
    return false;
  }
}

export function isWebSqliteStandby(web: WebGlobalsLike = globalThis as WebGlobalsLike): boolean {
  try {
    return web.sessionStorage?.getItem?.(WEB_SQLITE_STANDBY_KEY) === '1';
  } catch {
    return false;
  }
}

export function setWebSqliteStandby(standby: boolean, web: WebGlobalsLike = globalThis as WebGlobalsLike) {
  try {
    if (!web.sessionStorage) return;
    if (standby) web.sessionStorage.setItem(WEB_SQLITE_STANDBY_KEY, '1');
    else web.sessionStorage.removeItem(WEB_SQLITE_STANDBY_KEY);
  } catch {
    // Abaikan jika sessionStorage tidak tersedia.
  }
}

export function createWebTabCoordinator(options: {
  platform?: string;
  web?: WebGlobalsLike;
  hasLock?: () => boolean;
  onYieldRequested: () => void;
}) {
  const platform = options.platform ?? Platform.OS;
  const web = options.web ?? (globalThis as WebGlobalsLike);
  const ChannelCtor = web.BroadcastChannel;

  if (platform !== 'web' || typeof ChannelCtor !== 'function') {
    return {
      claimOwnership: () => undefined,
      close: () => undefined,
    };
  }

  const tabId = `${Date.now().toString().padStart(15, '0')}-${Math.random().toString(36).slice(2, 8)}`;
  const channel = new ChannelCtor(WEB_SQLITE_CHANNEL_NAME);
  let yielded = false;

  const onMessage = (event: WebBroadcastMessageEventLike) => {
    const payload = event?.data as { type?: unknown; from?: unknown } | null | undefined;
    if (payload?.type !== 'claim' || typeof payload.from !== 'string' || payload.from === tabId || yielded) {
      return;
    }
    const alreadyOwnsLock = options.hasLock?.() ?? true;
    // Jika kedua tab start di milidetik yang sama, hanya tab dengan ID lebih kecil yang mundur.
    if (alreadyOwnsLock || payload.from > tabId) {
      yielded = true;
      options.onYieldRequested();
    }
  };

  channel.addEventListener('message', onMessage);

  return {
    claimOwnership: () => {
      yielded = false;
      channel.postMessage({ type: 'claim', from: tabId });
    },
    close: () => {
      channel.removeEventListener('message', onMessage);
      channel.close();
    },
  };
}

/**
 * Mengoordinasikan kunci OPFS antar reload & tab sebelum `<SQLiteProvider>` dipasang
 * agar handle lama selesai ditutup sebelum `AccessHandlePoolVFS` diinisialisasi.
 */
export function acquireWebSqliteLock(
  options: {
    platform?: string;
    web?: WebGlobalsLike;
    timeoutMs?: number;
  } = {},
): Promise<{ acquired: boolean; release: () => void }> {
  const platform = options.platform ?? Platform.OS;
  const web = options.web ?? (globalThis as WebGlobalsLike);
  const timeoutMs = options.timeoutMs ?? 4000;

  const locks = web.navigator?.locks;
  if (platform !== 'web' || typeof locks?.request !== 'function') {
    return Promise.resolve({ acquired: true, release: () => undefined });
  }

  return new Promise((resolveAttempt) => {
    let settled = false;
    let released = false;
    let resolveHold: (() => void) | null = null;
    const abortController = new AbortController();

    const release = () => {
      if (released) return;
      released = true;
      clearTimeout(timer);
      abortController.abort();
      resolveHold?.();
      resolveHold = null;
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      released = true;
      abortController.abort();
      resolveAttempt({ acquired: false, release });
    }, timeoutMs);

    void Promise.resolve(
      locks.request(
        WEB_SQLITE_LOCK_NAME,
        { signal: abortController.signal },
        () =>
          new Promise<void>((resolveLock) => {
            if (released) {
              resolveLock();
              return;
            }
            resolveHold = resolveLock;
            clearTimeout(timer);
            if (!settled) {
              settled = true;
              resolveAttempt({ acquired: true, release });
            }
          }),
      ),
    ).catch(() => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolveAttempt({ acquired: !abortController.signal.aborted, release });
      }
    });
  });
}

function storageKeyLooksLocalToArus(key: string, databaseName: string) {
  const normalized = key.toLowerCase();
  return normalized === databaseName.toLowerCase()
    || normalized === `expo-sqlite:${databaseName.toLowerCase()}`
    || normalized === 'wa-sqlite'
    || normalized.startsWith('arus.');
}

function deleteIndexedDatabase(indexedDB: IndexedDbLike, name: string) {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase?.(name);
    if (!request) {
      resolve();
      return;
    }
    request.onsuccess = () => resolve();
    request.onblocked = () => reject(new Error(`Database lokal ${name} masih dibuka oleh tab lain. Tutup tab Arus lain lalu coba lagi.`));
    request.onerror = () => reject(request.error instanceof Error ? request.error : new Error(`Gagal menghapus IndexedDB ${name}.`));
  });
}

export async function clearWebSqliteStorage(databaseName = DEFAULT_DATABASE_NAME, web: WebGlobalsLike = globalThis as WebGlobalsLike) {
  // expo-sqlite Web (AccessHandlePoolVFS) menyimpan file database di OPFS direktori 'expo-sqlite'.
  const getDirectory = web.navigator?.storage?.getDirectory;
  if (typeof getDirectory === 'function') {
    try {
      const root = await getDirectory.call(web.navigator?.storage);
      if (!root?.removeEntry) throw new Error('Penyimpanan SQLite tidak dapat diakses.');
      await root.removeEntry('expo-sqlite', { recursive: true });
    } catch (error) {
      if (!(error instanceof Error && error.name === 'NotFoundError')) throw error;
    }
  }

  const indexedDB = web.indexedDB;
  if (typeof indexedDB?.databases === 'function' && typeof indexedDB.deleteDatabase === 'function') {
    const databases = await indexedDB.databases();
    await Promise.all(databases
      .map((database) => database.name)
      .filter((name): name is string => typeof name === 'string' && storageKeyLooksLocalToArus(name, databaseName))
      .map((name) => deleteIndexedDatabase(indexedDB, name)));
  } else if (!getDirectory) {
    throw new Error('Penyimpanan SQLite tidak dapat diakses.');
  }

  const localStorage = web.localStorage;
  if (localStorage) {
    const keys: string[] = [];
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key && storageKeyLooksLocalToArus(key, databaseName)) keys.push(key);
    }
    keys.forEach((key) => localStorage.removeItem(key));
  }
}

export async function resetLocalDeviceData(databaseName = DEFAULT_DATABASE_NAME, options: ResetOptions = {}) {
  const platform = options.platform ?? Platform.OS;
  const web = options.web ?? globalThis as WebGlobalsLike;
  await SQLite.deleteDatabaseAsync(databaseName).catch(async (error: unknown) => {
    if (platform !== 'web') {
      // Di Android, bila onInit gagal saat startup, native cache bisa masih memegang handle DB.
      // Coba buka-tutup handle lalu ulangi penghapusan sebelum melempar error.
      const msg = error instanceof Error ? error.message : String(error ?? '');
      if (/currently open|DeleteDatabase/i.test(msg) && typeof SQLite.openDatabaseAsync === 'function') {
        try {
          const handle = await SQLite.openDatabaseAsync(databaseName);
          await handle.closeAsync();
          await SQLite.deleteDatabaseAsync(databaseName);
          return;
        } catch {
          // Jatuh ke throw asli bila tetap terkunci.
        }
      }
      throw error;
    }
    if (!isWebSqliteVfsError(error) && !isWebSqliteAccessHandleError(error)) {
      throw error;
    }
    await clearWebSqliteStorage(databaseName, web);
  });

  // Hapus PIN & konfigurasi AI hanya setelah database berhasil dihapus agar
  // kegagalan hapus DB tidak pernah meninggalkan data tanpa perlindungan PIN.
  await Promise.all([
    removePin(),
    removeAiProviderConfig(),
  ]);
}
