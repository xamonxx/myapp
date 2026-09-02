import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Fragment } from 'react';
import { View, type ColorValue } from 'react-native';

import { colors, font, radius, spacing } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { useMetrics } from '@/theme/responsive';
import { AppText } from './app-text';
import { Card } from './card';
import { FinancialAmount } from './financial-amount';
import { ProgressBar } from './progress-bar';

export type HeroMetric = {
  label: string;
  /** Nominal dirender lewat FinancialAmount; teks bebas dikirim sebagai string. */
  value: number | string;
  tint?: ColorValue;
};

type DetailHeroCardProps = {
  eyebrow: string;
  icon: Glyph;
  title: string;
  /** Menjelaskan angka besarnya. Tanpa ini "Rp 1.350.000" ambigu: sisa atau total? */
  amountLabel: string;
  amount: number;
  amountTint?: ColorValue;
  /** 0..1 */
  progress: number;
  progressColor: ColorValue;
  progressTrack?: ColorValue;
  progressCaption: string;
  metrics: HeroMetric[];
  note?: string | null;
  /** Ditampilkan sebagai pita kecil, misalnya "Lunas" atau "Target tercapai". */
  badge?: { label: string; tint: ColorValue } | null;
};

function Metric({ metric }: { metric: HeroMetric }) {
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <AppText variant="micro" numberOfLines={1}>{metric.label}</AppText>
      {typeof metric.value === 'number' ? (
        <FinancialAmount
          value={metric.value}
          variant="subhead"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={{ color: metric.tint ?? colors.textPrimary, fontFamily: font.semibold, fontVariant: ['tabular-nums'] }}
        />
      ) : (
        <AppText
          variant="subhead"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={{ color: metric.tint ?? colors.textPrimary, fontFamily: font.semibold, fontVariant: ['tabular-nums'] }}
        >
          {metric.value}
        </AppText>
      )}
    </View>
  );
}

/**
 * Kartu ringkasan untuk layar detail Utang dan Tabungan.
 *
 * Versi sebelumnya menumpuk eyebrow, nama, satu angka besar tanpa keterangan,
 * bar, lalu kalimat "75% selesai · 5 Nov 2026". Angka besarnya tidak pernah
 * menyebut dirinya sisa atau total, persennya menempel pada tanggal yang juga
 * tidak berlabel, dan berapa yang sudah terbayar sama sekali tidak terlihat.
 * Di sini persentase pindah ke sisi bar, dan sisanya dijawab oleh satu strip
 * metrik berlabel — pola yang sama dengan kartu Saldo Tersedia di Ringkasan.
 */
export function DetailHeroCard({
  eyebrow,
  icon,
  title,
  amountLabel,
  amount,
  amountTint,
  progress,
  progressColor,
  progressTrack,
  progressCaption,
  metrics,
  note,
  badge,
}: DetailHeroCardProps) {
  const layout = useMetrics();
  const percent = Math.round(Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0)) * 100);

  return (
    <Card variant="highlight" style={{ padding: layout.cardPadding + 2, gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: radius.sm,
            borderCurve: 'continuous',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.accentSoft,
          }}
        >
          <MaterialCommunityIcons name={icon} size={19} color={colors.accentPrimary} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.9 }}>{eyebrow}</AppText>
          <AppText variant="headline" numberOfLines={1}>{title}</AppText>
        </View>
        {badge ? (
          <View style={{ paddingHorizontal: spacing.xs, minHeight: 26, justifyContent: 'center', borderRadius: radius.xs, backgroundColor: colors.accentSoft }}>
            <AppText variant="micro" style={{ color: badge.tint, fontFamily: font.bold }}>{badge.label}</AppText>
          </View>
        ) : null}
      </View>

      <View style={{ gap: 1 }}>
        <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.9 }}>{amountLabel}</AppText>
        <FinancialAmount
          value={amount}
          variant="financialHero"
          style={{ fontSize: layout.heroFontSize, lineHeight: Math.round(layout.heroFontSize * 1.14), color: amountTint ?? colors.textPrimary }}
          adjustsFontSizeToFit
          numberOfLines={1}
        />
      </View>

      {/* Persentase duduk di sisi bar yang diwakilinya, bukan menyatu dengan tanggal. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <ProgressBar progress={progress} color={progressColor} track={progressTrack} height={8} label={progressCaption} />
        </View>
        <AppText variant="caption" style={{ color: progressColor, fontFamily: font.bold, fontVariant: ['tabular-nums'] }}>{percent}%</AppText>
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
        {metrics.map((metric, index) => (
          <Fragment key={metric.label}>
            {index ? <View style={{ width: 1, backgroundColor: colors.borderSubtle }} /> : null}
            <Metric metric={metric} />
          </Fragment>
        ))}
      </View>

      {note ? <AppText variant="caption">{note}</AppText> : null}
    </Card>
  );
}

/** Dipakai layar detail untuk menandai tenggat yang lewat atau sudah dekat. */
export function deadlineTone(iso: string | null, today: string): ColorValue | undefined {
  if (!iso) return undefined;
  if (iso < today) return colors.negative;
  const soon = new Date(`${today}T00:00:00Z`);
  soon.setUTCDate(soon.getUTCDate() + 7);
  return iso <= soon.toISOString().slice(0, 10) ? colors.warning : undefined;
}
