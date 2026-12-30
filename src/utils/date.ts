export function todayIso() {
  return localTodayIso();
}

export function localTodayIso(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})/;

/**
 * Tanggal ringkas untuk baris daftar, chip, dan strip metrik: 28/8/2026.
 *
 * Sebelumnya "5 Nov 2026" lewat Intl. Panjangnya berubah-ubah mengikuti nama
 * bulan, jadi di kolom sempit seperti "Jatuh tempo" ia terpotong jadi
 * "5 Nov 20…". Dirakit dari string ISO langsung, bukan lewat Intl, sehingga
 * hasilnya tidak bergantung pada data ICU perangkat.
 */
export function formatDate(value: string | null) {
  if (!value) return 'Tanpa tenggat';
  const parts = ISO_DATE.exec(value);
  if (!parts) return value;
  const [, year, month, day] = parts;
  return `${Number(day)}/${Number(month)}/${year}`;
}

export function formatFullDate(value: string) {
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsed);
}

export function formatTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(parsed);
}

export function formatDateTime(value: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(parsed);
}

export function monthKey() {
  return todayIso().slice(0, 7);
}

/** Kunci bulan sebelum `key` (format YYYY-MM), menyeberangi pergantian tahun. */
export function previousMonthKey(key = monthKey()) {
  const [year, month] = key.split('-').map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return monthKey();
  const date = new Date(Date.UTC(year, month - 2, 1));
  return date.toISOString().slice(0, 7);
}

/** Rentang tanggal inklusif-eksklusif untuk satu bulan: `[awal, sebelum)`. */
export function monthRange(key = monthKey()) {
  const [year, month] = key.split('-').map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return monthRange(monthKey());
  return {
    start: `${key}-01`,
    end: new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10),
  };
}

export function daysInMonth(key = monthKey()) {
  const [year, month] = key.split('-').map(Number);
  if (!Number.isFinite(year) || !Number.isFinite(month)) return 30;
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/**
 * Berapa hari bulan ini sudah berjalan. Untuk bulan lampau mengembalikan
 * seluruh hari, sehingga rata-rata harian bulan pembanding tetap benar.
 */
export function daysElapsed(key = monthKey(), today = todayIso()) {
  const current = today.slice(0, 7);
  if (key < current) return daysInMonth(key);
  if (key > current) return 0;
  return Number(today.slice(8, 10));
}

/** Geser kunci bulan (YYYY-MM) sebanyak `offset`, menyeberangi pergantian tahun. */
export function shiftMonthKey(key: string, offset: number) {
  const [year, month] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + offset, 1)).toISOString().slice(0, 7);
}

/** Tanggal ISO `days` hari yang lalu, dipakai untuk rentang cash-flow harian. */
export function isoDaysAgo(days: number, today = todayIso()) {
  const [year, month, day] = today.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day - days)).toISOString().slice(0, 10);
}

/** Nama bulan pendek untuk sumbu grafik, misalnya `Agu`. */
export function formatMonthShort(key: string) {
  const [year, month] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatMonthLabel(key: string) {
  const [year, month] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}
