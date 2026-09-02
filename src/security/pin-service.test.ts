import * as SecureStore from 'expo-secure-store';

import { attemptUnlock, hasPin, pinLockStatus, removePin, savePin, verifyPin } from './pin-service';

jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  randomUUID: () => 'fixed-salt',
  digestStringAsync: async (_algorithm: string, value: string) => `digest-${[...value].reduce((sum, character, index) => sum + character.charCodeAt(0) * (index + 1), 0)}`,
}));

// Mock harus peduli pada key: PIN dan penghitung kegagalan tinggal di dua entri
// berbeda, dan penyimpanan yang key-blind membuat yang satu menimpa yang lain.
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, next: string) => { store.set(key, next); }),
    deleteItemAsync: jest.fn(async (key: string) => { store.delete(key); }),
  };
});

describe('flow PIN lokal', () => {
  it('tidak membuka kunci saat PIN hilang', async () => {
    await expect(verifyPin('1234')).resolves.toBe(false);
  });

  it.each(['null', '[]', '{}', '{"salt":"","digest":"x"}'])('menolak record PIN rusak %s', async (raw) => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce(raw);
    await expect(verifyPin('1234')).rejects.toThrow('Data PIN lokal tidak valid');
  });
  beforeEach(async () => {
    await removePin();
    jest.clearAllMocks();
  });

  it('menyimpan hash dan memverifikasi PIN tanpa menyimpan angka mentah', async () => {
    await savePin('1234');

    expect(await hasPin()).toBe(true);
    expect(await verifyPin('1234')).toBe(true);
    expect(await verifyPin('9999')).toBe(false);
    const stored = jest.mocked(SecureStore.setItemAsync).mock.calls[0][1];
    expect(stored).not.toContain('1234');
  });

  it('menolak format PIN invalid dan menangani data SecureStore rusak', async () => {
    await expect(savePin('12ab')).rejects.toThrow('4–6 angka');
    jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce('{rusak');
    await expect(verifyPin('1234')).rejects.toThrow('Data PIN lokal rusak');
  });

  it('menghapus PIN', async () => {
    await savePin('123456');
    await removePin();
    expect(await hasPin()).toBe(false);
  });

});

describe('jeda percobaan PIN', () => {
  beforeEach(async () => {
    await removePin();
    await savePin('1234');
  });
  afterEach(() => jest.restoreAllMocks());

  it('membiarkan lima percobaan lalu memberi jeda pada yang keenam', async () => {
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      expect(await attemptUnlock('9999')).toEqual({ status: 'wrong', lock: { lockedForMs: 0, attemptsLeft: 5 - attempt } });
    }
    const sixth = await attemptUnlock('9999');
    expect(sixth.status).toBe('wrong');
    expect(sixth.status === 'wrong' && sixth.lock.lockedForMs).toBeGreaterThan(0);
  });

  it('menolak PIN benar selama jeda berjalan lalu menerimanya setelah lewat', async () => {
    for (let attempt = 0; attempt < 6; attempt += 1) await attemptUnlock('9999');
    expect((await attemptUnlock('1234')).status).toBe('locked');

    jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 31_000);
    expect((await attemptUnlock('1234')).status).toBe('unlocked');
  });

  it('mereset penghitung setelah berhasil membuka', async () => {
    await attemptUnlock('9999');
    expect((await pinLockStatus()).attemptsLeft).toBe(4);
    expect((await attemptUnlock('1234')).status).toBe('unlocked');
    expect(await pinLockStatus()).toEqual({ lockedForMs: 0, attemptsLeft: 5 });
  });

  it('membersihkan jeda ketika PIN diganti atau dimatikan', async () => {
    for (let attempt = 0; attempt < 6; attempt += 1) await attemptUnlock('9999');
    expect((await pinLockStatus()).lockedForMs).toBeGreaterThan(0);

    await savePin('4321');
    expect(await pinLockStatus()).toEqual({ lockedForMs: 0, attemptsLeft: 5 });
  });
});
