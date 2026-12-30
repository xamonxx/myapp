import { useState } from 'react';
import { View, type ColorValue } from 'react-native';

import type { FinancialInsights } from '@/database/types';
import { font, radius, spacing, useResolvedTheme, type Palette } from '@/theme';
import type { Glyph } from '@/theme/icons';
import { useMetrics } from '@/theme/responsive';
import { evaluateHealth, type HealthStatus } from '@/utils/insights';
import { AppIcon } from './app-icon';
import { AppText } from './app-text';
import { Card } from './card';
import { AnimatedChevron, CollapsibleContent } from './collapsible';
import { PressableScale } from './pressable-scale';
import { ProgressBar } from './progress-bar';

type Tone = { accent: ColorValue; soft: ColorValue; icon: Glyph; badge: string };

function toneFor(status: HealthStatus, palette: Palette): Tone {
  if (status === 'healthy') return { accent: palette.positive, soft: palette.positiveSoft, icon: 'shield', badge: 'Sehat' };
  if (status === 'watch') return { accent: palette.warning, soft: palette.warningSoft, icon: 'alert-circle', badge: 'Perlu perhatian' };
  if (status === 'wasteful') return { accent: palette.negative, soft: palette.negativeSoft, icon: 'trending-up', badge: 'Boros' };
  return { accent: palette.info, soft: palette.infoSoft, icon: 'activity', badge: 'Belum dinilai' };
}

export function InsightCard({ insights }: { insights: FinancialInsights }) {
  const { palette } = useResolvedTheme();
  const metrics = useMetrics();
  const [showReason, setShowReason] = useState(false);
  const verdict = evaluateHealth(insights);
  const tone = toneFor(verdict.status, palette);

  return (
    <Card compact style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View
          style={{
            width: metrics.iconTile,
            height: metrics.iconTile,
            borderRadius: radius.sm,
            borderCurve: 'continuous',
            backgroundColor: tone.soft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <AppIcon name={tone.icon} size={18} color={tone.accent} />
        </View>
        <View style={{ flex: 1, gap: 1 }}>
          <AppText variant="micro" style={{ color: tone.accent, letterSpacing: 0.6, textTransform: 'uppercase' }}>
            {tone.badge}
          </AppText>
          <AppText variant="headline">{verdict.headline}</AppText>
        </View>
        {verdict.score !== null ? (
          <View style={{ alignItems: 'flex-end' }}>
            <AppText style={{ fontSize: 24, lineHeight: 28, fontFamily: font.bold, color: tone.accent, fontVariant: ['tabular-nums'] }}>
              {verdict.score}
            </AppText>
            <AppText variant="micro">/100</AppText>
          </View>
        ) : null}
      </View>

      <AppText variant="caption" style={{ color: palette.textSecondary }}>
        {verdict.detail}
      </AppText>

      {verdict.components.length ? (
        <View>
          <PressableScale
            accessibilityRole="button"
            accessibilityState={{ expanded: showReason }}
            accessibilityLabel={showReason ? 'Sembunyikan alasan penilaian' : 'Lihat alasan penilaian'}
            scaleTo={0.98}
            onPress={() => setShowReason((current) => !current)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.xxs,
              minHeight: 30,
              borderRadius: radius.xs,
            }}
          >
            <AppText variant="caption" style={{ color: palette.accentPrimary, fontFamily: font.semibold }}>
              {showReason ? 'Tutup rincian' : 'Kenapa begini?'}
            </AppText>
            <AnimatedChevron open={showReason} size={15} color={palette.accentPrimary} />
          </PressableScale>

          <CollapsibleContent open={showReason}>
            <View
              style={{
                gap: spacing.sm,
                marginTop: spacing.xs,
                paddingTop: spacing.sm,
                borderTopWidth: 1,
                borderTopColor: palette.borderSubtle,
              }}
            >
              {verdict.components.map((component) => (
                <View key={component.key} style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <AppText variant="caption" style={{ flex: 1, color: palette.textPrimary, fontFamily: font.semibold }}>
                      {component.label}
                    </AppText>
                    <AppText variant="micro">bobot {component.weight}</AppText>
                  </View>
                  <ProgressBar progress={component.score} color={tone.accent} label={component.label} height={4} />
                  <AppText variant="micro">{component.detail}</AppText>
                </View>
              ))}
              <AppText variant="micro">Komponen tanpa data tidak ikut dihitung, bukan dianggap nol.</AppText>
            </View>
          </CollapsibleContent>
        </View>
      ) : null}
    </Card>
  );
}
