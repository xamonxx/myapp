import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';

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

function boundedFontSize(base: number, fontScale: number, maxGrowth: number) {
  const safeScale = fontScale > 0 ? fontScale : 1;
  return Math.round((base * Math.min(safeScale, maxGrowth)) / safeScale);
}

export function useMetrics() {
  const { width, height, fontScale } = useWindowDimensions();

  return useMemo(() => {
    const size = screenSize(width);
    const landscape = width > height;
    const isWide = width >= 768;

    return {
      size,
      width,
      height,
      landscape,
      isCompact: size === 'compact',
      isTablet: size === 'tablet',
      isWide,

      // Jarak horizontal tepi layar — rapat namun bernapas.
      gutter: pick(size, { compact: 14, regular: 16, large: 18, tablet: 24 }),
      // Mobile fokus 1 kolom padat; Web/Tablet melebar ke 980px untuk Bento workspace.
      contentMaxWidth: isWide ? 980 : 540,
      /** Batas lebar form/sheet agar field input tidak terlalu melebar di layar desktop. */
      formMaxWidth: 560,
      /** Jarak antar section dipangkas dari 28–32px menjadi 16–20px agar compact. */
      sectionGap: pick(size, { compact: 14, regular: 16, large: 18, tablet: 20 }),

      cardRadius: pick(size, { compact: 12, regular: 14, large: 14, tablet: 16 }),
      compactRadius: pick(size, { compact: 10, regular: 12, large: 12, tablet: 12 }),
      sheetRadius: pick(size, { compact: 18, regular: 20, large: 20, tablet: 22 }),
      cardPadding: pick(size, { compact: 14, regular: 15, large: 16, tablet: 18 }),
      compactCardPadding: pick(size, { compact: 10, regular: 12, large: 12, tablet: 14 }),

      // Tinggi kontrol compact & ramping namun tetap mudah disentuh (langsung atau via hitSlop).
      buttonHeight: 44,
      inputHeight: 42,
      controlHeight: 36,

      iconTile: pick(size, { compact: 34, regular: 36, large: 38, tablet: 38 }),
      chartHeight: pick(size, { compact: 180, regular: 196, large: 210, tablet: 236 }),

      moneyFieldFontSize: boundedFontSize(
        pick(size, { compact: 18, regular: 19, large: 20, tablet: 21 }),
        fontScale,
        1.12,
      ),
      heroFontSize: boundedFontSize(
        pick(size, { compact: 28, regular: 32, large: 34, tablet: 38 }),
        fontScale,
        1.15,
      ),
      titleFontSize: boundedFontSize(
        pick(size, { compact: 22, regular: 24, large: 26, tablet: 28 }),
        fontScale,
        1.2,
      ),
      tabLabelSize: boundedFontSize(
        pick(size, { compact: 10, regular: 10.5, large: 11, tablet: 11.5 }),
        fontScale,
        1.2,
      ),
      tabIconSize: pick(size, { compact: 19, regular: 20, large: 20, tablet: 21 }),
    };
  }, [width, height, fontScale]);
}

export type Metrics = ReturnType<typeof useMetrics>;
