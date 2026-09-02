import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

// Ukuran layout diturunkan dari lebar layar dan fontScale, bukan angka mati.
// Tanpa ini, satu set konstanta harus melayani ponsel 360dp sampai tablet, dan
// selalu ada yang korban.

export type ScreenSize = 'compact' | 'regular' | 'large' | 'tablet';

function screenSize(width: number): ScreenSize {
  if (width >= 768) return 'tablet';
  if (width >= 400) return 'large';
  if (width >= 360) return 'regular';
  return 'compact';
}

function pick<T>(size: ScreenSize, values: Record<ScreenSize, T>) {
  return values[size];
}

/**
 * Teks besar tidak perlu ikut membesar sebanyak teks isi. Helper ini membalik
 * penskalaan otomatis React Native lalu memasang batas sendiri, sehingga angka
 * hero tetap tumbuh saat pengguna menaikkan ukuran font sistem, tapi berhenti
 * sebelum merusak tata letak.
 */
function boundedFontSize(base: number, fontScale: number, maxGrowth: number) {
  const safeScale = fontScale > 0 ? fontScale : 1;
  return Math.round((base * Math.min(safeScale, maxGrowth)) / safeScale);
}

export function useMetrics() {
  const { width, height, fontScale } = useWindowDimensions();

  return useMemo(() => {
    const size = screenSize(width);
    const landscape = width > height;

    return {
      size,
      width,
      height,
      landscape,
      isCompact: size === 'compact',
      isTablet: size === 'tablet',

      // Jarak dari tepi layar ke konten.
      gutter: pick(size, { compact: 16, regular: 20, large: 20, tablet: 24 }),
      // Konten dipusatkan di layar lebar agar baris teks tidak terlalu panjang.
      contentMaxWidth: 560,
      /** Jarak antar section di satu layar. */
      sectionGap: pick(size, { compact: 28, regular: 28, large: 32, tablet: 32 }),

      cardRadius: pick(size, { compact: 22, regular: 22, large: 24, tablet: 24 }),
      compactRadius: pick(size, { compact: 18, regular: 18, large: 20, tablet: 20 }),
      sheetRadius: pick(size, { compact: 28, regular: 28, large: 32, tablet: 32 }),
      cardPadding: pick(size, { compact: 18, regular: 20, large: 20, tablet: 20 }),
      compactCardPadding: pick(size, { compact: 12, regular: 14, large: 14, tablet: 14 }),

      // ---- Tinggi kontrol, semuanya di atas ambang sentuh 44pt ----
      buttonHeight: 52,
      inputHeight: 50,
      controlHeight: 46,

      iconTile: pick(size, { compact: 40, regular: 40, large: 44, tablet: 44 }),
      chartHeight: pick(size, { compact: 132, regular: 148, large: 162, tablet: 180 }),

      // Angka di dalam field input tidak boleh sebesar Saldo Utama di Ringkasan:
      // field setinggi itu memakan seperempat layar dan mendorong CTA keluar dari
      // jangkauan ibu jari.
      moneyFieldFontSize: boundedFontSize(
        pick(size, { compact: 28, regular: 30, large: 32, tablet: 34 }),
        fontScale,
        1.15,
      ),
      heroFontSize: boundedFontSize(
        pick(size, { compact: 32, regular: 38, large: 42, tablet: 46 }),
        fontScale,
        1.15,
      ),
      titleFontSize: boundedFontSize(
        pick(size, { compact: 27, regular: 31, large: 34, tablet: 37 }),
        fontScale,
        1.2,
      ),
      tabLabelSize: boundedFontSize(
        pick(size, { compact: 10.5, regular: 11, large: 11.5, tablet: 12 }),
        fontScale,
        1.25,
      ),
      tabIconSize: pick(size, { compact: 22, regular: 23, large: 24, tablet: 25 }),
    };
  }, [width, height, fontScale]);
}

export type Metrics = ReturnType<typeof useMetrics>;
