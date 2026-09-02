import { View, type ColorValue } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors, font, spacing } from '@/theme';
import type { HealthStatus } from '@/utils/insights';
import { AppText } from './app-text';

type FinancialHealthRingProps = {
  /** 0..100, atau null saat data belum cukup dinilai. */
  score: number | null;
  status: string;
  color: ColorValue;
  size?: number;
  thickness?: number;
};

export function FinancialHealthRing({ score, status, color, size = 108, thickness = 10 }: FinancialHealthRingProps) {
  const center = size / 2;
  const radius = center - thickness / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = score === null ? 0 : Math.min(1, Math.max(0, score / 100));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={score === null ? `Skor kesehatan keuangan belum tersedia. ${status}` : `Skor kesehatan keuangan ${score} dari 100. ${status}`}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={center} cy={center} r={radius} stroke={colors.surfaceSecondary} strokeWidth={thickness} fill="none" />
        {score === null ? null : (
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={color}
            strokeWidth={thickness}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
            // Mulai dari jam 12, bukan jam 3.
            transform={`rotate(-90 ${center} ${center})`}
          />
        )}
      </Svg>

      {/*
        Skor dan "/100" ditumpuk, bukan berdampingan. Berdampingan, keduanya
        membentuk satu baris lebar yang menabrak sisi kiri dan kanan cincin —
        di dalam lingkaran, ruang yang tersedia paling sempit justru di baris
        yang melewati titik pusat.
      */}
      <View style={{ alignItems: 'center', paddingHorizontal: thickness }}>
        {score === null ? (
          <AppText variant="section" style={{ color: colors.textTertiary }}>—</AppText>
        ) : (
          <>
            <AppText
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={{ fontSize: Math.round(size * 0.32), lineHeight: Math.round(size * 0.36), fontFamily: font.bold, color, fontVariant: ['tabular-nums'] }}
            >
              {score}
            </AppText>
            <AppText variant="micro" style={{ marginTop: -3, color: colors.textTertiary }}>/100</AppText>
          </>
        )}
      </View>
    </View>
  );
}

export function HealthDeltaChip({ delta }: { delta: number | null }) {
  if (delta === null) return null;
  const rising = delta > 0;
  const flat = delta === 0;
  const tone = flat ? colors.textSecondary : rising ? colors.positive : colors.negative;
  const label = flat ? 'Sama seperti bulan lalu' : `${rising ? '+' : ''}${delta} vs bulan lalu`;

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: spacing.sm,
        minHeight: 28,
        justifyContent: 'center',
        borderRadius: 14,
        backgroundColor: flat ? colors.surfaceSecondary : rising ? colors.positiveSoft : colors.negativeSoft,
      }}
    >
      <AppText variant="caption" numberOfLines={1} style={{ color: tone }}>{label}</AppText>
    </View>
  );
}

/**
 * Warna dibaca saat dipanggil, bukan disimpan sebagai konstanta modul, agar
 * ikut berganti ketika tema sistem berubah.
 */
export function healthTone(status: HealthStatus) {
  if (status === 'healthy') return colors.positive;
  if (status === 'watch') return colors.warning;
  if (status === 'wasteful') return colors.negative;
  return colors.textTertiary;
}
