import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AccountIcon } from '@/components/account-icon';
import { AppText } from '@/components/app-text';
import { BudgetHealthSection } from '@/components/budget-health';
import { Card } from '@/components/card';
import { CashflowChart } from '@/components/cashflow-chart';
import { TopSpending } from '@/components/category-breakdown';
import { DataLoadError } from '@/components/data-load-error';
import { FinancialAmount } from '@/components/financial-amount';
import { FinancialHealthRing, HealthDeltaChip, healthTone } from '@/components/financial-health-ring';
import { FloatingActionButton } from '@/components/floating-action-button';
import { GlassIconButton } from '@/components/glass-icon-button';
import { LoadingSkeleton } from '@/components/loading-skeleton';
import { PressableScale } from '@/components/pressable-scale';
import { QuickActions } from '@/components/quick-actions';
import { PageHeader, ScreenScaffold, useScreenInsets } from '@/components/screen-scaffold';
import { SectionHeading } from '@/components/section-heading';
import { SegmentedControl } from '@/components/segmented-control';
import { SmartInsight } from '@/components/smart-insight';
import type { Account, CashflowPoint, CashflowRange, DashboardSummary, FinancialInsights } from '@/database/types';
import { useRepository } from '@/database/use-repository';
import { useAppStore } from '@/stores/app-store';
import { persistAmountPrivacy } from '@/services/privacy-service';
import { showError } from '@/stores/feedback-store';
import { colors, font, radius, spacing } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { useMetrics } from '@/theme/responsive';
import { formatCompactMoney } from '@/utils/currency';
import { formatMonthLabel, monthKey } from '@/utils/date';
import { evaluateHealth, healthDelta } from '@/utils/insights';
import type { BudgetHealth } from '@/utils/budget-health';

const RANGES: { value: CashflowRange; label: string }[] = [
  { value: '1B', label: '1B' },
  { value: '3B', label: '3B' },
  { value: '6B', label: '6B' },
  { value: '1T', label: '1T' },
];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 11) return 'Selamat pagi';
  if (hour < 15) return 'Selamat siang';
  if (hour < 19) return 'Selamat sore';
  return 'Selamat malam';
}

export default function DashboardScreen() {
  const router = useRouter();
  const repository = useRepository();
  const metrics = useMetrics();
  const { contentStyle, scrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const privacySaving = useAppStore((state) => state.privacySaving);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [budgetHealth, setBudgetHealth] = useState<BudgetHealth | null>(null);
  const [insights, setInsights] = useState<FinancialInsights | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [range, setRange] = useState<CashflowRange>('1B');
  const [series, setSeries] = useState<CashflowPoint[]>([]);
  const [loadError, setLoadError] = useState(false);

  const load = useCallback(() => {
    void revision;
    setLoadError(false);
    Promise.all([repository.getDashboard(), repository.getInsights(), repository.listAccounts(), repository.getBudgetHealth()])
      .then(([dashboard, analysis, accountRows, budget]) => {
        setSummary(dashboard);
        setInsights(analysis);
        setAccounts(accountRows);
        setBudgetHealth(budget);
      })
      .catch(() => setLoadError(true));
  }, [repository, revision]);
  useFocusEffect(load);

  useEffect(() => {
    let active = true;
    repository.getCashflowSeries(range)
      .then((rows) => { if (active) setSeries(rows); })
      .catch(() => { if (active) setSeries([]); });
    return () => { active = false; };
  }, [range, repository, revision]);

  if (loadError) return <ScreenScaffold><DataLoadError onRetry={load} /></ScreenScaffold>;
  if (!summary || !insights || !budgetHealth) return <LoadingSkeleton />;

  const verdict = evaluateHealth(insights);
  const delta = healthDelta(insights);
  const tone = healthTone(verdict.status);

  return (
    <ScreenScaffold>
      <PageHeader
        eyebrow={formatMonthLabel(monthKey())}
        title="Ringkasan"
        subtitle={`${greeting()}. Beginilah kondisi uangmu bulan ini.`}
        action={(
          <GlassIconButton
            icon={hideAmounts ? uiIcons.hidden : uiIcons.visible}
            color={colors.accentPrimary}
            label={hideAmounts ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
            disabled={privacySaving}
            onPress={() => {
              void persistAmountPrivacy(repository, !hideAmounts).catch(() => {
                showError('Pengaturan belum tersimpan', 'Coba lagi.');
              });
            }}
          />
        )}
      />

      <ScrollView
        contentInsetAdjustmentBehavior="never"
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[contentStyle, { paddingBottom: scrollPadding, gap: metrics.sectionGap }]}
      >
        {/* Hero: berapa uang yang tersedia, dan apakah bulan ini surplus. */}
        <Card variant="highlight" style={{ padding: metrics.cardPadding + 4, gap: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <MaterialCommunityIcons name="wallet-outline" size={18} color={colors.accentPrimary} />
            </View>
            <View style={{ gap: 3 }}>
              <AppText variant="caption" style={{ color: colors.accentPrimary, letterSpacing: 0.5 }}>SALDO TERSEDIA</AppText>
              <AppText variant="micro">Seluruh rekening aktif</AppText>
            </View>
          </View>

          <FinancialAmount
            value={summary.availableBalance}
            variant="financialHero"
            style={{ fontSize: metrics.heroFontSize, lineHeight: Math.round(metrics.heroFontSize * 1.14) }}
            adjustsFontSizeToFit
            numberOfLines={1}
          />

          <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, minHeight: 30, borderRadius: 15, backgroundColor: summary.netCashflow >= 0 ? colors.positiveSoft : colors.negativeSoft }}>
            <MaterialCommunityIcons name={summary.netCashflow >= 0 ? 'arrow-top-right' : 'arrow-bottom-right'} size={15} color={summary.netCashflow >= 0 ? colors.positive : colors.negative} />
            <AppText variant="caption" style={{ color: summary.netCashflow >= 0 ? colors.positive : colors.negative }}>
              {hideAmounts ? 'Arus bersih disembunyikan' : `${summary.netCashflow >= 0 ? '+' : ''}${formatCompactMoney(summary.netCashflow)} arus bersih bulan ini`}
            </AppText>
          </View>

          <View style={{ flexDirection: 'row', gap: spacing.md, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
            <View style={{ flex: 1, gap: 1 }}>
              <AppText variant="micro">Pemasukan</AppText>
              <FinancialAmount value={summary.monthlyIncome} variant="headline" style={{ color: colors.positive }} adjustsFontSizeToFit numberOfLines={1} />
            </View>
            <View style={{ width: 1, backgroundColor: colors.borderSubtle }} />
            <View style={{ flex: 1, gap: 1 }}>
              <AppText variant="micro">Pengeluaran</AppText>
              <FinancialAmount value={summary.monthlyExpense} variant="headline" style={{ color: colors.negative }} adjustsFontSizeToFit numberOfLines={1} />
            </View>
          </View>
        </Card>

        <BudgetHealthSection health={budgetHealth} />

        {/* Pintasan mencatat, tepat setelah pengguna melihat sisa uangnya. */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Aksi cepat" />
          <Card>
            <QuickActions />
          </Card>
        </View>

        {/* Arus kas dengan rentang yang bisa dipilih. */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Arus kas" />
          <Card style={{ gap: spacing.md }}>
            <SegmentedControl items={RANGES} value={range} onChange={setRange} label="Rentang arus kas" />
            <CashflowChart data={series} />
          </Card>
        </View>

        {/* Kesehatan keuangan: satu angka yang menjawab "membaik atau tidak". */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Kesehatan keuangan" />
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={`${verdict.headline}. Buka analisis.`}
            dimTo={0.82}
            onPress={() => router.push('/analysis')}
          >
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
              <FinancialHealthRing score={verdict.score} status={verdict.headline} color={tone} size={88} thickness={9} />
              <View style={{ flex: 1, gap: spacing.xs }}>
                <AppText variant="headline" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{verdict.headline}</AppText>
                <AppText variant="caption" numberOfLines={2}>{verdict.detail}</AppText>
                <HealthDeltaChip delta={delta} />
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textSecondary} />
            </Card>
          </PressableScale>
        </View>

        <SmartInsight insights={insights} onPress={() => router.push('/analysis')} />

        <TopSpending insights={insights} onPress={() => router.push('/analysis')} />

        {/* Target dan kewajiban, berdampingan agar keduanya terlihat sekaligus. */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeading title="Target & kewajiban" />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Buka tabungan"
              dimTo={0.82}
              containerStyle={{ flex: 1 }}
              onPress={() => router.push('/savings')}
            >
              <Card compact style={{ gap: spacing.xxs, minHeight: 100 }}>
                <View style={{ width: 28, height: 28, borderRadius: radius.sm, backgroundColor: colors.infoSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <MaterialCommunityIcons name="piggy-bank-outline" size={16} color={colors.info} />
                </View>
                <AppText variant="micro">Tabungan terkumpul</AppText>
                <FinancialAmount value={summary.savingsAllocated} variant="headline" adjustsFontSizeToFit numberOfLines={1} style={{ color: colors.info }} />
              </Card>
            </PressableScale>

            <PressableScale
              accessibilityRole="button"
              accessibilityLabel="Buka utang dan piutang"
              dimTo={0.82}
              containerStyle={{ flex: 1 }}
              onPress={() => router.push('/debts')}
            >
              <Card compact style={{ gap: spacing.xxs, minHeight: 100 }}>
                <View style={{ width: 28, height: 28, borderRadius: radius.sm, backgroundColor: colors.warningSoft, alignItems: 'center', justifyContent: 'center' }}>
                  <MaterialCommunityIcons name="hand-coin-outline" size={16} color={colors.warning} />
                </View>
                <AppText variant="micro">Utang aktif</AppText>
                <FinancialAmount value={summary.activeDebt} variant="headline" adjustsFontSizeToFit numberOfLines={1} style={{ color: colors.warning }} />
              </Card>
            </PressableScale>
          </View>
        </View>

        {/* Rekening dibuat ringkas: tinggi penuh akan mendominasi layar. */}
        <View style={{ gap: spacing.sm }}>
          <SectionHeading
            title="Rekening"
            action={(
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel="Lihat semua rekening"
                hitSlop={10}
                onPress={() => router.push('/accounts')}
                style={{ minHeight: 36, justifyContent: 'center', paddingLeft: spacing.sm }}
              >
                <AppText variant="subhead" style={{ color: colors.accentPrimary, fontFamily: font.semibold }}>Semua rekening</AppText>
              </PressableScale>
            )}
          />
          <Card style={{ paddingVertical: spacing.xs }}>
            {accounts.slice(0, 3).map((account, index) => (
              <View key={account.id}>
                {index ? <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 56 }} /> : null}
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={`Atur saldo ${account.name}`}
                  onPress={() => router.push({ pathname: '/account/[id]', params: { id: account.id } })}
                  style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs }}
                >
                  <AccountIcon name={account.name} type={account.type} size={40} />
                  <AppText variant="headline" numberOfLines={1} style={{ flex: 1 }}>{account.name}</AppText>
                  <FinancialAmount value={account.balance} variant="headline" adjustsFontSizeToFit numberOfLines={1} style={{ maxWidth: '45%' }} />
                </PressableScale>
              </View>
            ))}
          </Card>
        </View>
      </ScrollView>

      <FloatingActionButton label="Catat" onPress={() => router.push('/add-transaction')} />
    </ScreenScaffold>
  );
}
