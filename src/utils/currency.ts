const currency = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatMoney(amount: number) {
  const normalized = Object.is(amount, -0) ? 0 : amount;
  return currency.format(normalized).replace(/\s/g, ' ');
}

const compactCurrency = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  notation: 'compact',
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

export function formatCompactMoney(amount: number) {
  const normalized = Object.is(amount, -0) ? 0 : amount;
  // Notasi ringkas hanya berguna untuk nominal besar. Di bawah itu ia justru
  // menghasilkan "Rp 0,0" alih-alih "Rp 0".
  if (Math.abs(normalized) < 10_000) return formatMoney(normalized);
  // Sebagian mesin ICU tetap menyisakan desimal nol pada nilai bulat.
  return compactCurrency.format(normalized).replace(/,0(?=\D|$)/, '').replace(/\s/g, ' ');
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

/**
 * Mengolah perubahan teks dari input uang terformat (mis. "1.000.000").
 * Saat pengguna menekan Backspace tepat setelah pemisah ribuan (`.`),
 * browser/OS hanya menghapus titiknya sehingga digitnya tidak berubah.
 * Fungsi ini mendeteksi titik yang terhapus dan ikut menghapus satu digit
 * tepat sebelum titik tersebut.
 */
export function nextMoneyDigits(previousValue: string, nextDisplayText: string, allowZero = false) {
  const prevDigits = clampAmountInput(previousValue);
  const prevDisplay = formatMoneyInput(prevDigits);

  if (
    prevDigits.length > 0 &&
    nextDisplayText.length === prevDisplay.length - 1 &&
    digitsOnly(nextDisplayText) === prevDigits
  ) {
    let diffIndex = 0;
    while (diffIndex < nextDisplayText.length && prevDisplay[diffIndex] === nextDisplayText[diffIndex]) {
      diffIndex += 1;
    }
    if (prevDisplay[diffIndex] === '.') {
      const digitsBefore = digitsOnly(prevDisplay.slice(0, diffIndex)).length;
      if (digitsBefore > 0) {
        const reduced = prevDigits.slice(0, digitsBefore - 1) + prevDigits.slice(digitsBefore);
        const clamped = clampAmountInput(reduced);
        return !allowZero && clamped === '0' ? '' : clamped;
      }
    }
  }

  const next = clampAmountInput(nextDisplayText);
  return !allowZero && next === '0' ? '' : next;
}

export function parseMoney(value: string) {
  const digits = digitsOnly(value);
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isSafeInteger(parsed) || parsed > MAX_AMOUNT) return MAX_AMOUNT;
  return parsed;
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
