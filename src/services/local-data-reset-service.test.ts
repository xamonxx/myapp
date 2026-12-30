import { deleteDatabaseAsync } from 'expo-sqlite';

import { removePin } from '@/security/pin-service';
import { removeAiProviderConfig } from './ai-provider-service';
import {
  acquireWebSqliteLock,
  clearWebSqliteReloadGuard,
  clearWebSqliteStorage,
  consumeWebSqliteAutoReloadBudget,
  createWebTabCoordinator,
  isWebSqliteAccessHandleError,
  isWebSqliteStandby,
  isWebSqliteVfsError,
  reloadWebApp,
  resetLocalDeviceData,
  setWebSqliteStandby,
  shouldReloadForDatabaseRetry,
  type WebGlobalsLike,
} from './local-data-reset-service';

jest.mock('expo-sqlite', () => ({
  deleteDatabaseAsync: jest.fn(async () => undefined),
}));

jest.mock('@/security/pin-service', () => ({
  removePin: jest.fn(async () => undefined),
}));

jest.mock('./ai-provider-service', () => ({
  removeAiProviderConfig: jest.fn(async () => undefined),
}));

function createSuccessfulDeleteRequest() {
  const request = {
    error: undefined,
    onblocked: null,
    onerror: null,
    onsuccess: null,
  } as {
    error?: unknown;
    onblocked: (() => void) | null;
    onerror: (() => void) | null;
    onsuccess: (() => void) | null;
  };
  Promise.resolve().then(() => request.onsuccess?.());
  return request;
}

function createWebHarness() {
  let keys = ['theme', 'harus-disimpan', 'expo-sqlite:other.db', 'arus.ai.provider.v1', 'expo-sqlite:arus.db'];
  const removedKeys: string[] = [];
  const session = new Map<string, string>();
  return {
    removedKeys,
    web: {
      localStorage: {
        get length() { return keys.length; },
        key: (index: number) => keys[index] ?? null,
        removeItem: jest.fn((key: string) => {
          removedKeys.push(key);
          keys = keys.filter((candidate) => candidate !== key);
        }),
      },
      sessionStorage: {
        getItem: (key: string) => session.get(key) ?? null,
        setItem: (key: string, value: string) => { session.set(key, value); },
        removeItem: (key: string) => { session.delete(key); },
      },
      indexedDB: {
        databases: jest.fn(async () => [
          { name: 'wa-sqlite' },
          { name: 'arus.db' },
          { name: 'unrelated' },
        ]),
        deleteDatabase: jest.fn(() => createSuccessfulDeleteRequest()),
      },
      location: {
        reload: jest.fn(),
      },
    },
  };
}

describe('local-data-reset-service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(deleteDatabaseAsync).mockResolvedValue(undefined);
  });

  it('mengenali error VFS SQLite web', () => {
    expect(isWebSqliteVfsError(new Error('Invalid VFS state'))).toBe(true);
    expect(shouldReloadForDatabaseRetry(new Error('Invalid VFS state'), 'web')).toBe(true);
    expect(shouldReloadForDatabaseRetry(new Error('Invalid VFS state'), 'ios')).toBe(false);
  });

  it('mengenali error access handle SQLite web saat database dibuka tab lain', () => {
    const error = new Error("Failed to execute 'createSyncAccessHandle': Access Handles cannot be created");
    expect(isWebSqliteAccessHandleError(error)).toBe(true);
    expect(shouldReloadForDatabaseRetry(error, 'web')).toBe(true);
  });

  it('memuat ulang browser untuk retry VFS web', () => {
    const { web } = createWebHarness();
    reloadWebApp(web as unknown as WebGlobalsLike);
    expect(web.location.reload).toHaveBeenCalled();
  });

  it('membersihkan storage SQLite web yang terkait Arus', async () => {
    const { removedKeys, web } = createWebHarness();

    await clearWebSqliteStorage('arus.db', web as unknown as WebGlobalsLike);

    expect(removedKeys).toEqual(['arus.ai.provider.v1', 'expo-sqlite:arus.db']);
    expect(web.indexedDB.deleteDatabase).toHaveBeenCalledWith('wa-sqlite');
    expect(web.indexedDB.deleteDatabase).toHaveBeenCalledWith('arus.db');
    expect(web.indexedDB.deleteDatabase).not.toHaveBeenCalledWith('unrelated');
  });

  it('tidak melepas PIN bila OPFS masih terkunci saat reset', async () => {
    const { web, removedKeys } = createWebHarness();
    const blocked = {
      ...web,
      navigator: { storage: { getDirectory: async () => ({
        removeEntry: async () => { throw new Error('OPFS busy'); },
      }) } },
    };
    jest.mocked(deleteDatabaseAsync).mockRejectedValueOnce(new Error('Invalid VFS state'));
    await expect(resetLocalDeviceData('arus.db', { platform: 'web', web: blocked as unknown as WebGlobalsLike })).rejects.toThrow('OPFS busy');
    expect(removedKeys).toEqual([]);
    expect(removePin).not.toHaveBeenCalled();
    expect(removeAiProviderConfig).not.toHaveBeenCalled();
  });

  it('reset lokal menghapus database, PIN, dan konfigurasi AI', async () => {
    await resetLocalDeviceData('arus.db', { platform: 'ios' });

    expect(deleteDatabaseAsync).toHaveBeenCalledWith('arus.db');
    expect(removePin).toHaveBeenCalled();
    expect(removeAiProviderConfig).toHaveBeenCalled();
  });

  it('fallback reset web membersihkan storage saat deleteDatabaseAsync gagal karena VFS', async () => {
    const { web } = createWebHarness();
    jest.mocked(deleteDatabaseAsync).mockRejectedValueOnce(new Error('Invalid VFS state'));

    await resetLocalDeviceData('arus.db', { platform: 'web', web: web as unknown as WebGlobalsLike });

    expect(web.indexedDB.deleteDatabase).toHaveBeenCalledWith('wa-sqlite');
    expect(removePin).toHaveBeenCalled();
    expect(removeAiProviderConfig).toHaveBeenCalled();
  });

  it('membatasi auto-reload VFS agar tidak loop tak berujung dan mereset setelah clearWebSqliteReloadGuard', () => {
    const { web } = createWebHarness();
    const typedWeb = web as unknown as WebGlobalsLike;

    expect(consumeWebSqliteAutoReloadBudget(typedWeb, 1_000)).toBe(true);
    expect(consumeWebSqliteAutoReloadBudget(typedWeb, 2_000)).toBe(false);

    clearWebSqliteReloadGuard(typedWeb);
    expect(consumeWebSqliteAutoReloadBudget(typedWeb, 3_000)).toBe(true);
    expect(consumeWebSqliteAutoReloadBudget(typedWeb, 20_000)).toBe(true);
  });

  it('acquireWebSqliteLock menahan kunci hingga release dan menolak bersih saat timeout tab lain', async () => {
    let lockHeld = false;
    let holdPromise: Promise<void> | null = null;
    const mockWeb = {
      navigator: {
        locks: {
          request: jest.fn(async (_name: string, options: { signal?: AbortSignal }, cb: () => Promise<void>) => {
            if (options.signal?.aborted) throw new Error('AbortError');
            lockHeld = true;
            holdPromise = cb().finally(() => { lockHeld = false; });
            return holdPromise;
          }),
        },
      },
    } as unknown as WebGlobalsLike;

    const granted = await acquireWebSqliteLock({ platform: 'web', web: mockWeb, timeoutMs: 100 });
    expect(granted.acquired).toBe(true);
    expect(lockHeld).toBe(true);
    granted.release();
    await holdPromise;
    expect(lockHeld).toBe(false);

    const busyWeb = {
      navigator: {
        locks: {
          request: jest.fn((_name: string, options: { signal?: AbortSignal }) => new Promise<void>((_, reject) => {
            options.signal?.addEventListener('abort', () => reject(new Error('AbortError')));
          })),
        },
      },
    } as unknown as WebGlobalsLike;

    const timedOut = await acquireWebSqliteLock({ platform: 'web', web: busyWeb, timeoutMs: 15 });
    expect(timedOut.acquired).toBe(false);
    timedOut.release();
  });

  it('createWebTabCoordinator melepaskan tab lama ketika tab lain mengklaim kepemilikan', () => {
    const channels: { listeners: Set<(event: { data?: unknown }) => void>; closed: boolean }[] = [];

    class MockBroadcastChannel {
      listeners = new Set<(event: { data?: unknown }) => void>();
      closed = false;
      constructor() {
        channels.push(this);
      }
      postMessage(data: unknown) {
        channels.forEach((ch) => {
          if (!ch.closed) ch.listeners.forEach((fn) => fn({ data }));
        });
      }
      addEventListener(_type: 'message', fn: (event: { data?: unknown }) => void) {
        this.listeners.add(fn);
      }
      removeEventListener(_type: 'message', fn: (event: { data?: unknown }) => void) {
        this.listeners.delete(fn);
      }
      close() {
        this.closed = true;
      }
    }

    const onYield1 = jest.fn();
    const onYield2 = jest.fn();
    const web = { BroadcastChannel: MockBroadcastChannel } as unknown as WebGlobalsLike;

    const tab1 = createWebTabCoordinator({ platform: 'web', web, onYieldRequested: onYield1 });
    const tab2 = createWebTabCoordinator({ platform: 'web', web, onYieldRequested: onYield2 });

    tab2.claimOwnership();
    expect(onYield1).toHaveBeenCalledTimes(1);
    expect(onYield2).not.toHaveBeenCalled();

    tab1.close();
    tab2.close();
  });

  it('menyimpan dan menghapus flag standby SQLite web', () => {
    const { web } = createWebHarness();
    const typedWeb = web as unknown as WebGlobalsLike;
    expect(isWebSqliteStandby(typedWeb)).toBe(false);
    setWebSqliteStandby(true, typedWeb);
    expect(isWebSqliteStandby(typedWeb)).toBe(true);
    setWebSqliteStandby(false, typedWeb);
    expect(isWebSqliteStandby(typedWeb)).toBe(false);
  });
});
