import type { RecipientDetails } from '@/database/types';

export function normalizeRecipient(input: RecipientDetails): RecipientDetails {
  const bank_name = input.bank_name.trim().replace(/\s+/g, ' ').toUpperCase();
  const account_number = input.account_number.replace(/[\s-]/g, '');
  const account_holder = input.account_holder.trim().replace(/\s+/g, ' ');
  if (bank_name.length < 2 || bank_name.length > 80) throw new Error('Nama bank harus 2-80 karakter.');
  if (!/^\d{4,34}$/.test(account_number)) throw new Error('Nomor rekening harus 4-34 angka.');
  if (account_holder.length < 2 || account_holder.length > 120) throw new Error('Nama pemilik rekening harus 2-120 karakter.');
  return { bank_name, account_number, account_holder };
}

export function maskAccountNumber(value: string) {
  const compact = value.replace(/[\s-]/g, '');
  if (!compact) return '****';
  if (compact.length <= 4) return `**** ${compact}`;
  return `**** ${compact.slice(-4)}`;
}
