import { formatDate, formatFullDate, formatMonthLabel, formatMonthShort, isoDaysAgo, monthKey, todayIso } from './date';

describe('tanggal kalender lokal', () => {
  afterEach(() => jest.useRealTimers());
  it('memakai tanggal dan bulan lokal pada pergantian bulan tengah malam', () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 8, 1, 0, 15));
    expect(todayIso()).toBe('2026-09-01');
    expect(monthKey()).toBe('2026-09');
    expect(isoDaysAgo(1)).toBe('2026-08-31');
  });
  it('nama bulan tidak bergeser karena zona waktu', () => {
    expect(formatMonthLabel('2026-01')).toBe('Januari 2026');
    expect(formatMonthShort('2026-08')).toBe('Agu');
  });
});

describe('formatDate', () => {
  // Regresi: regex pernah tertulis /^(d{4})-(d{2})-(d{2})/ tanpa backslash,
  // sehingga tidak pernah cocok dan fungsinya mengembalikan ISO mentah.
  it('renders a short numeric date without leading zeros', () => {
    expect(formatDate('2026-11-05')).toBe('5/11/2026');
    expect(formatDate('2026-08-28')).toBe('28/8/2026');
    expect(formatDate('2026-01-01')).toBe('1/1/2026');
  });

  it('never leaks the raw ISO string', () => {
    expect(formatDate('2026-11-05')).not.toContain('-');
  });

  it('accepts a full timestamp and keeps the date part', () => {
    expect(formatDate('2026-08-28T15:06:43.000Z')).toBe('28/8/2026');
  });

  it('labels a missing date instead of printing null', () => {
    expect(formatDate(null)).toBe('Tanpa tenggat');
  });
});

describe('formatFullDate', () => {
  it('keeps the weekday and spelled-out month for transaction records', () => {
    const rendered = formatFullDate('2026-08-28');
    expect(rendered).toContain('Agustus');
    expect(rendered).toContain('2026');
    expect(rendered).toMatch(/^\w+,/);
  });
});
