import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const PIN_KEY = 'arus.pin.v1';

type StoredPin = { salt: string; digest: string };

async function digest(pin: string, salt: string) {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function hasPin() {
  return (await SecureStore.getItemAsync(PIN_KEY)) !== null;
}

export async function savePin(pin: string) {
  if (!/^\d{4,6}$/.test(pin)) throw new Error('PIN harus 4–6 angka.');
  const salt = Crypto.randomUUID();
  const value: StoredPin = { salt, digest: await digest(pin, salt) };
  await SecureStore.setItemAsync(PIN_KEY, JSON.stringify(value), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function verifyPin(pin: string) {
  const raw = await SecureStore.getItemAsync(PIN_KEY);
  if (!raw) return true;
  const stored = JSON.parse(raw) as StoredPin;
  const candidate = await digest(pin, stored.salt);
  let difference = candidate.length ^ stored.digest.length;
  for (let index = 0; index < Math.min(candidate.length, stored.digest.length); index += 1) {
    difference |= candidate.charCodeAt(index) ^ stored.digest.charCodeAt(index);
  }
  return difference === 0;
}

export async function removePin() {
  await SecureStore.deleteItemAsync(PIN_KEY);
}
