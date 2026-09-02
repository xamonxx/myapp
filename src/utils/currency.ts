const currency = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatMoney(amount: number) {
  return currency.format(amount).replace(/\s/g, ' ');
}

const compactCurrency = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  notation: 'compact',
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatCompactMoney(amount: number) {
  // Notasi ringkas hanya berguna untuk nominal besar. Di bawah itu ia justru
  // menghasilkan "Rp 0,0" alih-alih "Rp 0".
  if (Math.abs(amount) < 10_000) return formatMoney(amount);
  // Sebagian mesin ICU tetap menyisakan desimal nol pada nilai bulat.
  return compactCurrency.format(amount).replace(/,0(?=\D|$)/, '');
}

export function digitsOnly(value: string) {
  return value.replace(/\D/g, '');
}

/**
 * Batas atas nominal: Rp 999.999.999.999.
 *
 * Tanpa batas, `Number.parseInt` melewati `MAX_SAFE_INTEGER` dan mengembalikan
 * nilai perkiraan seperti `1e22`. Nilai itu gagal pemeriksaan `isSafeInteger`
 * di repository, yang lalu melaporkannya sebagai "Nominal harus lebih dari
 * Rp0." — pesan yang membingungkan justru ketika angkanya sangat besar.
 * Batas 12 digit ini jauh di bawah MAX_SAFE_INTEGER dan tetap longgar untuk
 * keuangan pribadi.
 */
export const MAX_AMOUNT = 999_999_999_999;
export const MAX_AMOUNT_DIGITS = 12;

/**
 * Membersihkan ketikan nominal: hanya angka, tanpa nol di depan, dan dipotong
 * pada batas digit. Dipakai `MoneyInput` sebelum meneruskan ke layar, sehingga
 * nilai di luar batas tidak pernah sempat terbentuk.
 */
export function clampAmountInput(value: string) {
  return digitsOnly(value).replace(/^0+(?=\d)/, '').slice(0, MAX_AMOUNT_DIGITS);
}

export function parseMoney(value: string) {
  const digits = digitsOnly(value);
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isSafeInteger(parsed) ? parsed : MAX_AMOUNT;
}

/**
 * Alasan sebuah nominal ditolak, dalam kalimat yang bisa langsung ditampilkan.
 * `null` berarti nominalnya sah.
 */
export function amountProblem(amount: number, limit?: { max: number; reason: string }) {
  if (!Number.isFinite(amount) || amount <= 0) return 'Masukkan nominal lebih dari Rp0.';
  if (!Number.isSafeInteger(amount) || amount > MAX_AMOUNT) {
    return `Nominal terlalu besar. Maksimal ${formatMoney(MAX_AMOUNT)}.`;
  }
  if (limit && amount > limit.max) return limit.reason;
  return null;
}

export function formatMoneyInput(value: string) {
  const amount = parseMoney(value);
  return amount ? new Intl.NumberFormat('id-ID').format(amount) : '';
}
