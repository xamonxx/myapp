import type { CategorySpend, FinancialInsights } from '@/database/types';

import { dailyAverage, evaluateHealth, expenseTrend, fastestRising, healthDelta, projectedExpense, topCategory } from './insights';

function category(name: string, amount: number, previousAmount = 0, discretionary = true): CategorySpend {
  return { key: name, name, icon: 'circle', color: '#000000', amount, previousAmount, discretionary };
}

function insights(overrides: Partial<FinancialInsights> = {}): FinancialInsights {
  return {
    month: '2026-08',
    income: 5_000_000,
    expense: 3_000_000,
    previousExpense: 2_500_000,
    categories: [category('Makanan', 1_800_000, 1_500_000), category('Transportasi', 1_200_000, 1_000_000)],
    largestTransaction: { name: 'Makanan', amount: 400_000, date: '2026-08-10' },
    debtBurden: 0,
    daysElapsed: 10,
    daysInMonth: 31,
    previous: null,
    ...overrides,
  };
}

/** Potret bulan lalu tanpa properti `previous`, seperti yang dikirim repository. */
function priorMonth(overrides: Partial<FinancialInsights> = {}) {
  const { previous: _ignored, ...rest } = insights({ month: '2026-07', ...overrides });
  return rest;
}

describe('analisa kesehatan keuangan', () => {
  it('tidak memvonis boros ketika pemasukan belum dicatat', () => {
    const verdict = evaluateHealth(insights({ income: 0, previousExpense: 0 }));

    expect(verdict.status).toBe('insufficient');
    expect(verdict.score).toBeNull();
    expect(verdict.detail).toContain('Catat pemasukan');
  });

  it('tetap menahan vonis ketika hanya tren bulanan yang tersedia', () => {
    const verdict = evaluateHealth(insights({ income: 0, categories: [] }));

    expect(verdict.status).toBe('insufficient');
  });

  it('menormalisasi ulang bobot saat sebagian komponen tidak punya data', () => {
    const withoutHistory = evaluateHealth(insights({ previousExpense: 0 }));

    expect(withoutHistory.components.map((item) => item.key)).toEqual(['savings', 'spread', 'debt']);
    expect(withoutHistory.score).toBeGreaterThanOrEqual(0);
    expect(withoutHistory.score).toBeLessThanOrEqual(100);
  });

  it('menilai sehat saat pengeluaran ditekan dan utang bersih', () => {
    const verdict = evaluateHealth(insights({ expense: 3_000_000, previousExpense: 4_000_000 }));

    expect(verdict.status).toBe('healthy');
    expect(verdict.detail).toContain('lebih hemat');
  });

  it('menilai boros saat pengeluaran melampaui pemasukan', () => {
    const verdict = evaluateHealth(insights({ expense: 6_000_000, previousExpense: 2_000_000, debtBurden: 6_000_000 }));

    expect(verdict.status).toBe('wasteful');
    expect(verdict.detail).toContain('lebih boros');
    expect(verdict.detail).toContain('Makanan');
  });

  it('menyebut kategori terbesar sebagai sumber pemborosan', () => {
    const data = insights();

    expect(topCategory(data)?.name).toBe('Makanan');
    expect(evaluateHealth(data).detail).toContain('Makanan');
  });

  it('mengabaikan komitmen saat mencari kategori terbesar', () => {
    const data = insights({
      categories: [category('Bayar utang', 5_000_000, 0, false), category('Makanan', 900_000, 700_000)],
    });

    expect(topCategory(data)?.name).toBe('Makanan');
  });

  it('menghitung laju harian dan proyeksi akhir bulan', () => {
    const data = insights({ expense: 1_000_000, daysElapsed: 10, daysInMonth: 30 });

    expect(dailyAverage(data)).toBe(100_000);
    expect(projectedExpense(data)).toBe(3_000_000);
  });

  it('tidak membagi dengan nol di hari pertama bulan', () => {
    const data = insights({ daysElapsed: 0 });

    expect(dailyAverage(data)).toBe(0);
    expect(projectedExpense(data)).toBe(0);
  });

  it('melaporkan tren hanya bila ada bulan pembanding', () => {
    expect(expenseTrend(insights({ previousExpense: 0 }))).toBeNull();
    expect(expenseTrend(insights({ expense: 3_000_000, previousExpense: 2_000_000 }))).toBeCloseTo(0.5);
  });

  it('menghitung selisih skor ketika kedua bulan sebanding', () => {
    const data = insights({
      expense: 2_800_000,
      previous: priorMonth({ expense: 3_400_000 }),
    });

    const delta = healthDelta(data);
    expect(delta).not.toBeNull();
    expect(delta).toBe((evaluateHealth(data).score ?? 0) - (evaluateHealth(data.previous!).score ?? 0));
  });

  it('menyembunyikan selisih ketika belum ada bulan pembanding', () => {
    expect(healthDelta(insights({ previous: null }))).toBeNull();
  });

  it('menyembunyikan selisih ketika kedua bulan dinilai dari komponen berbeda', () => {
    // Bulan lalu tanpa pemasukan kehilangan komponen savings dan debt, jadi
    // skornya lahir dari formula lain dan tidak boleh dikurangkan begitu saja.
    const data = insights({
      previous: priorMonth({ income: 0, previousExpense: 2_000_000 }),
    });

    expect(evaluateHealth(data).score).not.toBeNull();
    expect(healthDelta(data)).toBeNull();
  });

  it('menemukan kategori yang naik paling cepat', () => {
    const data = insights({
      categories: [category('Makanan', 1_100_000, 1_000_000), category('Hiburan', 600_000, 200_000)],
    });

    expect(fastestRising(data)?.category.name).toBe('Hiburan');
  });
});
