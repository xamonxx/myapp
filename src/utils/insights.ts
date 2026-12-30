import type { FinancialInsights, MonthlyInsights } from '@/database/types';

// Penilaian "boros atau tidak" sengaja dibuat transparan: tiap komponen punya
// bobot tetap, alasannya bisa dibaca pengguna, dan komponen yang datanya belum
// ada dikeluarkan dari perhitungan alih-alih dianggap nol. Tanpa aturan itu,
// orang yang belum mencatat pemasukan akan divonis boros hanya karena datanya
// belum lengkap.

export type HealthStatus = 'insufficient' | 'healthy' | 'watch' | 'wasteful';

export type HealthComponent = {
  key: 'savings' | 'trend' | 'spread' | 'debt';
  label: string;
  weight: number;
  /** 0..1, hanya untuk komponen yang datanya tersedia. */
  score: number;
  detail: string;
};

export type HealthVerdict = {
  status: HealthStatus;
  /** 0..100, atau null saat data belum cukup dinilai. */
  score: number | null;
  headline: string;
  detail: string;
  components: HealthComponent[];
};

const WEIGHTS = { savings: 40, trend: 25, spread: 15, debt: 20 } as const;

/**
 * Bobot minimum sebelum Arus berani memberi vonis. Dipatok 40 agar tren bulanan
 * saja tidak cukup: menyimpulkan "sehat" hanya karena pengeluaran turun, tanpa
 * tahu pemasukan maupun sebarannya, akan menyesatkan.
 */
const MINIMUM_WEIGHT = 40;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const percent = (value: number) => `${Math.round(Math.abs(value) * 100)}%`;

export function discretionaryTotal(insights: MonthlyInsights) {
  return insights.categories.filter((item) => item.discretionary).reduce((sum, item) => sum + item.amount, 0);
}

export function topCategory(insights: MonthlyInsights) {
  return insights.categories.filter((item) => item.discretionary && item.amount > 0).sort((a, b) => b.amount - a.amount)[0] ?? null;
}

/** Kategori dengan kenaikan relatif terbesar dibanding bulan lalu. */
export function fastestRising(insights: MonthlyInsights) {
  return insights.categories
    .filter((item) => item.discretionary && item.previousAmount > 0 && item.amount > item.previousAmount)
    .map((item) => ({ category: item, growth: (item.amount - item.previousAmount) / item.previousAmount }))
    .sort((a, b) => b.growth - a.growth)[0] ?? null;
}

/** Perkiraan total pengeluaran sampai akhir bulan bila laju sekarang bertahan. */
export function projectedExpense(insights: MonthlyInsights) {
  if (insights.daysElapsed <= 0) return 0;
  return Math.round((insights.expense / insights.daysElapsed) * insights.daysInMonth);
}

export function dailyAverage(insights: MonthlyInsights) {
  if (insights.daysElapsed <= 0) return 0;
  return Math.round(insights.expense / insights.daysElapsed);
}

/** Perubahan total pengeluaran terhadap bulan lalu, atau null bila tak ada pembanding. */
export function expenseTrend(insights: MonthlyInsights) {
  if (insights.previousExpense <= 0) return null;
  return (insights.expense - insights.previousExpense) / insights.previousExpense;
}

function buildComponents(insights: MonthlyInsights): HealthComponent[] {
  const components: HealthComponent[] = [];
  const discretionary = discretionaryTotal(insights);

  if (insights.income > 0) {
    const rate = (insights.income - insights.expense) / insights.income;
    components.push({
      key: 'savings',
      label: 'Sisa yang berhasil disimpan',
      weight: WEIGHTS.savings,
      // Menyisihkan 20% dari pemasukan dianggap nilai penuh.
      score: clamp01(rate / 0.2),
      detail: rate >= 0
        ? `${percent(rate)} dari pemasukan tersisa bulan ini.`
        : `Pengeluaran melebihi pemasukan sebesar ${percent(rate)}.`,
    });
  }

  const trend = expenseTrend(insights);
  if (trend !== null) {
    components.push({
      key: 'trend',
      label: 'Tren vs bulan lalu',
      weight: WEIGHTS.trend,
      // Turun 10% atau lebih bernilai penuh; naik 25% atau lebih bernilai nol.
      score: clamp01((0.25 - trend) / 0.35),
      detail: trend > 0
        ? `Pengeluaran naik ${percent(trend)} dari bulan lalu.`
        : `Pengeluaran turun ${percent(trend)} dari bulan lalu.`,
    });
  }

  const top = topCategory(insights);
  if (discretionary > 0 && top) {
    const share = top.amount / discretionary;
    components.push({
      key: 'spread',
      label: 'Sebaran pengeluaran',
      weight: WEIGHTS.spread,
      // Terpusat di satu kategori berarti rapuh; di bawah 25% dianggap sehat.
      score: clamp01((0.6 - share) / 0.35),
      detail: `${percent(share)} pengeluaranmu ada di ${top.name}.`,
    });
  }

  if (insights.income > 0) {
    const ratio = insights.debtBurden / insights.income;
    components.push({
      key: 'debt',
      label: 'Beban utang',
      weight: WEIGHTS.debt,
      // Sisa kewajiban 1,5x pemasukan bulanan dianggap batas bawah.
      score: clamp01(1 - ratio / 1.5),
      detail: insights.debtBurden > 0
        ? `Sisa kewajiban setara ${percent(ratio)} pemasukan bulanan.`
        : 'Tidak ada kewajiban yang tersisa.',
    });
  }

  return components;
}

function statusFor(score: number): Exclude<HealthStatus, 'insufficient'> {
  if (score >= 70) return 'healthy';
  if (score >= 45) return 'watch';
  return 'wasteful';
}

const HEADLINES: Record<Exclude<HealthStatus, 'insufficient'>, string> = {
  healthy: 'Keuangan sehat',
  watch: 'Perlu diperhatikan',
  wasteful: 'Pengeluaran berlebih',
};

function buildDetail(insights: MonthlyInsights) {
  const parts: string[] = [];
  const trend = expenseTrend(insights);
  if (trend !== null && Math.abs(trend) >= 0.02) {
    parts.push(`${percent(trend)} lebih ${trend > 0 ? 'boros' : 'hemat'} dari bulan lalu`);
  }
  const top = topCategory(insights);
  const discretionary = discretionaryTotal(insights);
  if (top && discretionary > 0) {
    parts.push(`terbesar di ${top.name} (${percent(top.amount / discretionary)})`);
  }
  if (!parts.length) return 'Belum ada pola yang menonjol dari pengeluaranmu.';
  return `${parts.join(', ').replace(/^./, (character) => character.toUpperCase())}.`;
}

export function evaluateHealth(insights: MonthlyInsights): HealthVerdict {
  const components = buildComponents(insights);
  const availableWeight = components.reduce((sum, item) => sum + item.weight, 0);

  if (availableWeight < MINIMUM_WEIGHT) {
    return {
      status: 'insufficient',
      score: null,
      headline: 'Belum cukup data',
      detail: insights.income > 0
        ? 'Catat beberapa transaksi lagi agar Arus bisa membaca polanya.'
        : 'Catat pemasukan bulan ini agar Arus bisa membandingkannya dengan pengeluaran.',
      components,
    };
  }

  const weighted = components.reduce((sum, item) => sum + item.score * item.weight, 0);
  const score = Math.round((weighted / availableWeight) * 100);

  return {
    status: statusFor(score),
    score,
    headline: HEADLINES[statusFor(score)],
    detail: buildDetail(insights),
    components,
  };
}

/**
 * Selisih skor terhadap bulan lalu.
 *
 * Dikembalikan hanya bila kedua bulan menghasilkan skor nyata DAN memakai
 * himpunan komponen yang sama. Kalau bulan lalu belum punya data pemasukan
 * sementara bulan ini punya, kedua skor lahir dari formula berbeda dan
 * selisihnya menyesatkan — dalam kasus itu lebih baik tidak menampilkan apa pun.
 */
export function healthDelta(insights: FinancialInsights): number | null {
  if (!insights.previous) return null;
  const current = evaluateHealth(insights);
  const previous = evaluateHealth(insights.previous);
  if (current.score === null || previous.score === null) return null;

  const shape = (verdict: HealthVerdict) => verdict.components.map((item) => item.key).sort().join(',');
  if (shape(current) !== shape(previous)) return null;

  return current.score - previous.score;
}
