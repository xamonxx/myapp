import * as Crypto from 'expo-crypto';

import { deleteLocalSecret, getLocalSecret, setLocalSecret } from '@/services/device-secure-store';

const PIN_KEY = 'arus.pin.v1';
/** Penghitung kegagalan disimpan terpisah dari PIN-nya sendiri. */
const GUARD_KEY = 'arus.pin.guard.v1';

/**
 * PIN 4 angka hanya punya 10.000 kombinasi dan `verifyPin` selesai dalam
 * milidetik. Tanpa jeda, siapa pun yang memegang perangkat bisa menghabiskan
 * seluruh ruang itu — hash bergaram dan perbandingan constant-time di bawah
 * tidak menolong sedikit pun terhadap serangan seperti itu.
 *
 * Lima percobaan pertama dibiarkan bebas supaya salah ketik biasa tidak
 * menghukum pemiliknya, lalu tiap kegagalan berikutnya menambah jeda.
 */
const FREE_ATTEMPTS = 5;
const LOCK_STEPS_MS = [30_000, 60_000, 300_000, 900_000];
let unlockQueue: Promise<unknown> = Promise.resolve();

type StoredPin = { salt: string; digest: string };
type PinGuard = { failures: number; lockedUntil: number };

/** Sisa jeda dan sisa percobaan gratis, keduanya siap ditampilkan. */
export type PinLock = { lockedForMs: number; attemptsLeft: number };

export type UnlockResult =
  | { status: 'unlocked' }
  | { status: 'wrong'; lock: PinLock }
  | { status: 'locked'; lock: PinLock };

function parseStoredPin(raw: string): StoredPin {
  let value: unknown;
  try { value = JSON.parse(raw); }
  catch { throw new Error('Data PIN lokal rusak. Coba buka ulang aplikasi.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || !('salt' in value) || typeof value.salt !== 'string' || !value.salt
    || !('digest' in value) || typeof value.digest !== 'string' || !value.digest) {
    throw new Error('Data PIN lokal tidak valid.');
  }
  return value as StoredPin;
}

async function digest(pin: string, salt: string) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

/**
 * Guard yang rusak atau hilang dibaca sebagai "belum ada kegagalan", bukan
 * dilempar sebagai galat; namun error dari storage tetap diteruskan agar
 * gagal baca Keychain/Keystore tidak membypass lockout.
 */
async function readGuard(): Promise<PinGuard> {
  const raw = await getLocalSecret(GUARD_KEY);
  if (!raw) return { failures: 0, lockedUntil: 0 };
  try {
    const value = JSON.parse(raw) as Partial<PinGuard>;
    return {
      failures: Number.isSafeInteger(value?.failures) && (value.failures as number) > 0 ? (value.failures as number) : 0,
      lockedUntil: Number.isFinite(value?.lockedUntil) && (value.lockedUntil as number) > 0 ? (value.lockedUntil as number) : 0,
    };
  } catch {
    return { failures: 0, lockedUntil: 0 };
  }
}

function toLock(guard: PinGuard): PinLock {
  return {
    lockedForMs: Math.max(0, guard.lockedUntil - Date.now()),
    attemptsLeft: Math.max(0, FREE_ATTEMPTS - guard.failures),
  };
}

export async function hasPin() {
  return (await getLocalSecret(PIN_KEY)) !== null;
}

export async function savePin(pin: string) {
  if (!/^\d{4,6}$/.test(pin)) throw new Error('PIN harus 4–6 angka.');
  const salt = Crypto.randomUUID();
  const value: StoredPin = { salt, digest: await digest(pin, salt) };
  await setLocalSecret(PIN_KEY, JSON.stringify(value));
  // PIN baru berarti riwayat kegagalan PIN lama tidak lagi relevan.
  await clearPinFailures();
}

export async function verifyPin(pin: string) {
  const raw = await getLocalSecret(PIN_KEY);
  if (!raw) return false;
  const stored = parseStoredPin(raw);
  if (!/^\d{4,6}$/.test(pin)) return false;
  const candidate = await digest(pin, stored.salt);
  let difference = candidate.length ^ stored.digest.length;
  for (let index = 0; index < Math.min(candidate.length, stored.digest.length); index += 1) {
    difference |= candidate.charCodeAt(index) ^ stored.digest.charCodeAt(index);
  }
  return difference === 0;
}

export async function removePin() {
  await deleteLocalSecret(PIN_KEY);
  await clearPinFailures();
}

/** Jeda yang sedang berlaku, dibaca saat layar kunci dibuka. */
export async function pinLockStatus(): Promise<PinLock> {
  return toLock(await readGuard());
}

export async function clearPinFailures() {
  await deleteLocalSecret(GUARD_KEY);
}

/**
 * Satu-satunya jalan masuk untuk layar kunci: memeriksa jeda, memverifikasi,
 * lalu memperbarui penghitung. Digabung di sini supaya pemanggil tidak bisa
 * lupa memasang salah satu bagiannya.
 */
export function attemptUnlock(pin: string): Promise<UnlockResult> {
  const task = unlockQueue.catch(() => undefined).then(async (): Promise<UnlockResult> => {
    const pinPresent = await hasPin();
    if (!pinPresent) return { status: 'unlocked' };
    const lock = toLock(await readGuard());
    if (lock.lockedForMs > 0) return { status: 'locked', lock };
    if (await verifyPin(pin)) {
      await clearPinFailures();
      return { status: 'unlocked' };
    }
    const guard = await readGuard();
    const failures = guard.failures + 1;
    const overflow = failures - FREE_ATTEMPTS;
    const penalty = overflow > 0 ? LOCK_STEPS_MS[Math.min(overflow, LOCK_STEPS_MS.length) - 1] : 0;
    const next: PinGuard = { failures, lockedUntil: penalty > 0 ? Date.now() + penalty : 0 };
    await setLocalSecret(GUARD_KEY, JSON.stringify(next));
    return { status: 'wrong', lock: toLock(next) };
  });
  unlockQueue = task.catch(() => undefined);
  return task;
}
