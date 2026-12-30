import { Fragment } from 'react';
import { View, type ColorValue } from 'react-native';
import Animated from 'react-native-reanimated';

import { colors, font, radius, spacing, useResolvedTheme } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { enterStagger } from '@/theme/motion';
import { useMetrics } from '@/theme/responsive';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { Card } from './card';
import { FinancialAmount } from './financial-amount';
import { ProgressBar } from './progress-bar';

/** Mengembalikan warna semantik tenggat bila sudah lewat dari hari ini. */
export function deadlineTone(date: string | null | undefined, today: string): ColorValue | undefined {
  if (!date) return undefined;
  return date < today ? colors.negative : undefined;
}

export type HeroMetric = {
  label: string;
  value: number | string;
  tint?: ColorValue;
};

type DetailHeroCardProps = {
  eyebrow: string;
  icon: Glyph;
  title: string;
  amountLabel: string;
  amount: number;
  amountTint?: ColorValue;
  progress: number;
  progressColor: ColorValue;
  progressTrack?: ColorValue;
  progressCaption: string;
  metrics: HeroMetric[];
  note?: string | null;
  badge?: { label: string; tint: ColorValue } | null;
};

function Metric({ metric }: { metric: HeroMetric }) {
  const { palette } = useResolvedTheme();
  return (
    <View style={{ flex: 1, gap: 2 }}>
      <AppText variant="micro" numberOfLines={1}>
        {metric.label}
      </AppText>
      {typeof metric.value === 'number' ? (
        <FinancialAmount
          value={metric.value}
          variant="subhead"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={{ color: metric.tint ?? palette.textPrimary, fontFamily: font.semibold, fontVariant: ['tabular-nums'] }}
        />
      ) : (
        <AppText
          variant="subhead"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          style={{ color: metric.tint ?? palette.textPrimary, fontFamily: font.semibold, fontVariant: ['tabular-nums'] }}
        >
          {metric.value}
        </AppText>
      )}
    </View>
  );
}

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
  const { palette } = useResolvedTheme();
  const layout = useMetrics();
  const percent = Math.round(Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0)) * 100);

  return (
    <Animated.View entering={enterStagger(0)}>
      <Card variant="highlight" style={{ padding: layout.cardPadding, gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: radius.md - 2,
              borderCurve: 'continuous',
              backgroundColor: palette.accentSoft,
              borderWidth: 1,
              borderColor: palette.borderSubtle,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AppIcon name={icon} size={17} color={progressColor} />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <AppText variant="micro" style={{ textTransform: 'uppercase', letterSpacing: 0.75, color: progressColor }}>
              {eyebrow}
            </AppText>
            <AppText variant="title" numberOfLines={1}>
              {title}
            </AppText>
          </View>
          {badge ? (
            <View
              style={{
                paddingHorizontal: spacing.sm,
                minHeight: 24,
                borderRadius: radius.full,
                backgroundColor: palette.surfaceSelected,
                borderWidth: 1,
                borderColor: palette.glassBorder,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AppText variant="micro" style={{ color: badge.tint }}>
                {badge.label}
              </AppText>
            </View>
          ) : null}
        </View>

        <View style={{ gap: 2 }}>
          <AppText variant="micro">{amountLabel}</AppText>
          <FinancialAmount
            value={amount}
            variant="financialHero"
            adjustsFontSizeToFit
            numberOfLines={1}
            style={{
              fontSize: layout.heroFontSize,
              lineHeight: Math.round(layout.heroFontSize * 1.14),
              color: amountTint ?? palette.textPrimary,
            }}
          />
        </View>

        <View style={{ gap: spacing.xxs }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AppText variant="micro">{progressCaption}</AppText>
            <AppText variant="caption" style={{ color: progressColor, fontFamily: font.semibold, fontVariant: ['tabular-nums'] }}>
              {percent}%
            </AppText>
          </View>
          <ProgressBar progress={progress} color={progressColor} track={progressTrack} height={6} label={`${title} ${percent}%`} />
        </View>

        {metrics.length ? (
          <View style={{ flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: palette.borderSubtle }}>
            {metrics.map((metric, index) => (
              <Fragment key={metric.label}>
                {index ? <View style={{ width: 1, backgroundColor: palette.borderSubtle }} /> : null}
                <Metric metric={metric} />
              </Fragment>
            ))}
          </View>
        ) : null}

        {note ? <AppText variant="caption" style={{ color: palette.textSecondary }}>{note}</AppText> : null}
      </Card>
    </Animated.View>
  );
}
