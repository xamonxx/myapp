import { evaluateBudgetHealth, type BudgetHealthInput } from './budget-health';
import { localTodayIso } from './date';

const base: BudgetHealthInput = { asOf: '2026-08-29', availableBalance: 500_000, firstRecordDate: '2026-07-01', recentExpense: 1_500_000 };

describe('daya tahan saldo', () => {
  it('membagi pengeluaran dengan hari kalender dan membulatkan hari penuh ke bawah', () => {
    expect(evaluateBudgetHealth(base)).toMatchObject({ historyDays: 30, averageDailyExpense: 50_000, runwayDays: 10, safeThrough: '2026-09-07', dailyAllowance: 166_666 });
    expect(evaluateBudgetHealth({ ...base, availableBalance: 99_999 })).toMatchObject({ runwayDays: 1, safeThrough: '2026-08-29' });
  });

  it('menggunakan rentang lebih pendek sejak catatan pertama, minimal tujuh hari', () => {
    expect(evaluateBudgetHealth({ ...base, firstRecordDate: '2026-08-22', recentExpense: 350_000 })).toMatchObject({ historyDays: 7, averageDailyExpense: 50_000, status: 'estimated' });
    expect(evaluateBudgetHealth({ ...base, firstRecordDate: '2026-08-23' })).toMatchObject({ historyDays: 6, status: 'insufficient', safeThrough: null });
  });

  it.each([null, '2026-08-29', '2026-09-01'])('tidak menebak tanggal tanpa riwayat: %s', (firstRecordDate) => {
    expect(evaluateBudgetHealth({ ...base, firstRecordDate, recentExpense: 0 })).toMatchObject({ historyDays: 0, status: 'insufficient', runwayDays: null });
  });

  it('menangani saldo nol, minus, belanja nol, dan saldo kurang dari sehari', () => {
    for (const availableBalance of [0, -10_000]) {
      expect(evaluateBudgetHealth({ ...base, availableBalance })).toMatchObject({ status: 'empty', runwayDays: 0, dailyAllowance: 0 });
    }
    expect(evaluateBudgetHealth({ ...base, recentExpense: 0 })).toMatchObject({ status: 'no-expense', runwayDays: null, safeThrough: null });
    expect(evaluateBudgetHealth({ ...base, availableBalance: 49_999 })).toMatchObject({ runwayDays: 0, safeThrough: null });
  });

  it('menghitung pergantian tahun, tahun kabisat, dan akhir bulan secara inklusif', () => {
    expect(evaluateBudgetHealth({ ...base, asOf: '2026-12-31' })).toMatchObject({ safeThrough: '2027-01-09', daysToMonthEnd: 1, dailyAllowance: 500_000 });
    expect(evaluateBudgetHealth({ ...base, asOf: '2028-02-28' })).toMatchObject({ safeThrough: '2028-03-08', daysToMonthEnd: 2 });
  });

  it('membatasi proyeksi jauh tanpa tanggal di luar rentang', () => {
    expect(evaluateBudgetHealth({ ...base, availableBalance: 999_999_999_999, recentExpense: 1 })).toMatchObject({ status: 'estimated', runwayDays: 365 });
  });

  it('mengambil tanggal kalender lokal, bukan tanggal UTC', () => {
    expect(localTodayIso(new Date(2026, 7, 29, 0, 1))).toBe('2026-08-29');
  });
});
