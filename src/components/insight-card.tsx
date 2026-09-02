import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { View, type ColorValue } from 'react-native';

import type { FinancialInsights } from '@/database/types';
import { colors, font, radius, spacing } from '@/theme';
import { useMetrics } from '@/theme/responsive';
import { evaluateHealth, type HealthStatus } from '@/utils/insights';
import { AppText } from './app-text';
import { Card } from './card';
import { PressableScale } from './pressable-scale';
import { ProgressBar } from './progress-bar';

type Tone = { accent: ColorValue; soft: ColorValue; icon: keyof typeof MaterialCommunityIcons.glyphMap; badge: string };

// Dibaca saat render agar warnanya ikut tema sistem.
function toneFor(status: HealthStatus): Tone {
  if (status === 'healthy') return { accent: colors.positive, soft: colors.positiveSoft, icon: 'shield-check-outline', badge: 'Sehat' };
  if (status === 'watch') return { accent: colors.warning, soft: colors.warningSoft, icon: 'alert-circle-outline', badge: 'Perlu perhatian' };
  if (status === 'wasteful') return { accent: colors.negative, soft: colors.negativeSoft, icon: 'trending-up', badge: 'Boros' };
  return { accent: colors.info, soft: colors.infoSoft, icon: 'chart-timeline-variant', badge: 'Belum dinilai' };
}

export function InsightCard({ insights }: { insights: FinancialInsights }) {
  const metrics = useMetrics();
  const [showReason, setShowReason] = useState(false);
  const verdict = evaluateHealth(insights);
  const tone = toneFor(verdict.status);

  return (
    <View>
    <Card style={{ gap: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
        <View style={{ width: metrics.iconTile, height: metrics.iconTile, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: tone.soft, alignItems: 'center', justifyContent: 'center' }}>
          <MaterialCommunityIcons name={tone.icon} size={22} color={tone.accent} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <AppText variant="caption" style={{ color: tone.accent, letterSpacing: 0.5, textTransform: 'uppercase' }}>{tone.badge}</AppText>
          <AppText variant="section">{verdict.headline}</AppText>
        </View>
        {verdict.score !== null ? (
          <View style={{ alignItems: 'flex-end' }}>
            <AppText style={{ fontSize: 30, lineHeight: 34, fontFamily: font.bold, color: tone.accent, fontVariant: ['tabular-nums'] }}>{verdict.score}</AppText>
            <AppText variant="micro">dari 100</AppText>
          </View>
        ) : null}
      </View>

      <AppText variant="subhead">{verdict.detail}</AppText>

      {verdict.components.length ? (
        <>
          <PressableScale
            accessibilityRole="button"
            accessibilityState={{ expanded: showReason }}
            accessibilityLabel={showReason ? 'Sembunyikan alasan penilaian' : 'Lihat alasan penilaian'}
            scaleTo={0.98}
            onPress={() => setShowReason((current) => !current)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 32 }}
          >
            <AppText variant="subhead" style={{ color: colors.accent, fontFamily: font.semibold }}>
              {showReason ? 'Tutup rincian' : 'Kenapa begini?'}
            </AppText>
            <MaterialCommunityIcons name={showReason ? 'chevron-up' : 'chevron-down'} size={18} color={colors.accent} />
          </PressableScale>

          {showReason ? (
            <View style={{ gap: spacing.md, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.separator }}>
              {verdict.components.map((component) => (
                <View key={component.key} style={{ gap: spacing.xs }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <AppText variant="subhead" style={{ flex: 1, color: colors.label, fontFamily: font.semibold }}>{component.label}</AppText>
                    <AppText variant="micro">bobot {component.weight}</AppText>
                  </View>
                  <ProgressBar progress={component.score} color={tone.accent} label={component.label} height={5} />
                  <AppText variant="caption">{component.detail}</AppText>
                </View>
              ))}
              <AppText variant="micro">Komponen tanpa data tidak ikut dihitung, bukan dianggap nol.</AppText>
            </View>
          ) : null}
        </>
      ) : null}
    </Card>
    </View>
  );
}
