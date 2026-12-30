import { adaptiveLabelStep, compactRupiah, getChartTheme, safePercent, shortLabel } from './chart-theme';

describe('chart-theme', () => {
  it('menyediakan palet dual-theme Gelap & Terang lengkap dan mematikan animasi saat reducedMotion aktif', () => {
    const dark = getChartTheme(true, false);
    const light = getChartTheme(false, true);

    expect(dark.isDark).toBe(true);
    expect(dark.base.animation).toBe(true);
    expect(dark.treemapPalette.length).toBeGreaterThanOrEqual(9);
    expect(dark.heatmapRange.length).toBe(4);
    expect(dark.omzetBar).not.toBe(light.omzetBar);

    expect(light.isDark).toBe(false);
    expect(light.base.animation).toBe(false);
    expect(light.tooltip.confine).toBe(true);
  });

  it('menjaga formatter angka dari pembagian nol, NaN, dan label panjang', () => {
    expect(safePercent(50, 0)).toBe('—');
    expect(safePercent(Number.NaN, 100)).toBe('—');
    expect(safePercent(25, 100)).toBe('25%');
    expect(compactRupiah(Number.NaN)).toBe('—');
    expect(shortLabel('Makan & Minum Harian', 10)).toBe('Makan & M…');
    expect(shortLabel('Kopi', 10)).toBe('Kopi');
    expect(adaptiveLabelStep(30)).toBe(4);
    expect(adaptiveLabelStep(6)).toBe(1);
  });
});
