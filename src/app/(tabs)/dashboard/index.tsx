import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { InteractionManager, ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AccountIcon } from '@/components/account-icon';
import { AppIcon } from '@/components/app-icon';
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
import { persistAmountPrivacy } from '@/services/privacy-service';
import { useAppStore } from '@/stores/app-store';
import { showError } from '@/stores/feedback-store';
import { useNotificationStore } from '@/stores/notification-store';
import { font, radius, spacing, useResolvedTheme } from '@/theme';
import { uiIcons } from '@/theme/icons';
import { enterStagger } from '@/theme/motion';
import { useMetrics } from '@/theme/responsive';
import type { BudgetHealth } from '@/utils/budget-health';
import { formatCompactMoney } from '@/utils/currency';
import { formatMonthLabel, monthKey } from '@/utils/date';
import { evaluateHealth, healthDelta } from '@/utils/insights';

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
  const { colors } = useResolvedTheme();
  const router = useRouter();
  const repository = useRepository();
  const metrics = useMetrics();
  const { contentStyle, scrollPadding } = useScreenInsets();
  const revision = useAppStore((state) => state.revision);
  const hideAmounts = useAppStore((state) => state.hideAmounts);
  const privacySaving = useAppStore((state) => state.privacySaving);
  const unreadNotifications = useNotificationStore((state) => state.unreadCount);
  const urgentNotifications = useNotificationStore((state) => state.urgentCount);
  const syncNotifications = useNotificationStore((state) => state.sync);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [budgetHealth, setBudgetHealth] = useState<BudgetHealth | null>(null);
  const [insights, setInsights] = useState<FinancialInsights | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [range, setRange] = useState<CashflowRange>('1B');
  const [series, setSeries] = useState<CashflowPoint[]>([]);
  const [loadError, setLoadError] = useState(false);
  const loadedRevisionRef = useRef(-1);
  const hasDataRef = useRef(false);
  const requestSeqRef = useRef(0);

  const fetchDashboard = useCallback(() => {
    const seq = (requestSeqRef.current += 1);
    setLoadError(false);
    Promise.all([repository.getDashboard(), repository.getInsights(), repository.listAccounts(), repository.getBudgetHealth()])
      .then(([dashboard, analysis, accountRows, budget]) => {
        if (seq !== requestSeqRef.current) return;
        hasDataRef.current = true;
        loadedRevisionRef.current = revision;
        setSummary(dashboard);
        setInsights(analysis);
        setAccounts(accountRows);
        setBudgetHealth(budget);
      })
      .catch(() => {
        if (seq === requestSeqRef.current) setLoadError(true);
      });
    void syncNotifications(repository).catch(() => undefined);
  }, [repository, revision, syncNotifications]);

  const load = useCallback(() => {
    if (hasDataRef.current && loadedRevisionRef.current === revision) return;
    if (!hasDataRef.current) {
      fetchDashboard();
      return;
    }
    const task = InteractionManager.runAfterInteractions(fetchDashboard);
    return () => task.cancel();
  }, [fetchDashboard, revision]);
  useFocusEffect(load);

  useEffect(() => {
    let active = true;
    repository.getCashflowSeries(range)
      .then((rows) => { if (active) setSeries(rows); })
      .catch(() => { if (active) setSeries([]); });
    return () => { active = false; };
  }, [range, repository, revision]);

  if (loadError) {
    return (
      <ScreenScaffold>
        <View style={{ flex: 1, justifyContent: 'center', paddingTop: spacing.xl }}>
          <DataLoadError onRetry={fetchDashboard} />
        </View>
      </ScreenScaffold>
    );
  }
  if (!summary || !insights || !budgetHealth) return <LoadingSkeleton />;

  const verdict = evaluateHealth(insights);
  const delta = healthDelta(insights);
  const tone = healthTone(verdict.status);

  const heroCard = (
    <Animated.View entering={enterStagger(0)}>
      <Card variant="highlight" style={{ padding: metrics.cardPadding + 2, gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <View style={{ width: 28, height: 28, borderRadius: radius.xs, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <AppIcon name="wallet" size={15} color={colors.accentPrimary} />
            </View>
            <View>
              <AppText variant="micro" style={{ color: colors.accentPrimary, letterSpacing: 0.7 }}>SALDO UTAMA</AppText>
              <AppText variant="micro" style={{ fontSize: 10 }}>Total seluruh rekening aktif</AppText>
            </View>
          </View>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              paddingHorizontal: 8,
              minHeight: 24,
              borderRadius: radius.full,
              backgroundColor: summary.netCashflow >= 0 ? colors.positiveSoft : colors.negativeSoft,
            }}
          >
            <AppIcon
              name={summary.netCashflow >= 0 ? 'arrow-up-right' : 'arrow-down-right'}
              size={12}
              color={summary.netCashflow >= 0 ? colors.positive : colors.negative}
            />
            <AppText
              variant="micro"
              style={{
                color: summary.netCashflow >= 0 ? colors.positive : colors.negative,
                fontVariant: ['tabular-nums'],
              }}
            >
              {hideAmounts ? '••••' : `${summary.netCashflow >= 0 ? '+' : ''}${formatCompactMoney(summary.netCashflow)}`}
            </AppText>
          </View>
        </View>

        <FinancialAmount
          value={summary.availableBalance}
          variant="financialHero"
          style={{ fontSize: metrics.heroFontSize, lineHeight: Math.round(metrics.heroFontSize * 1.12) }}
          adjustsFontSizeToFit
          numberOfLines={1}
        />

        <View style={{ flexDirection: 'row', gap: spacing.sm, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.borderSubtle }}>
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
    </Animated.View>
  );

  const quickActionsCard = (
    <Animated.View entering={enterStagger(1)}>
      <Card compact>
        <QuickActions />
      </Card>
    </Animated.View>
  );

  const cashflowCard = (
    <Animated.View entering={enterStagger(2)} style={{ gap: spacing.xs }}>
      <SectionHeading
        title="Arus kas"
        action={(
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Buka analisis grafik lengkap"
            hitSlop={8}
            onPress={() => router.push('/analysis')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 30 }}
          >
            <AppText variant="caption" style={{ color: colors.accentPrimary, fontFamily: font.semibold }}>Grafik analisis</AppText>
            <AppIcon name="chevron-right" size={14} color={colors.accentPrimary} />
          </PressableScale>
        )}
      />
      <Card compact style={{ gap: spacing.sm }}>
        <SegmentedControl items={RANGES} value={range} onChange={setRange} label="Rentang arus kas" compact />
        <CashflowChart data={series} />
      </Card>
    </Animated.View>
  );

  const healthCard = (
    <Animated.View entering={enterStagger(3)} style={{ gap: spacing.xs }}>
      <SectionHeading title="Kesehatan keuangan" />
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`${verdict.headline}. Buka analisis.`}
        dimTo={0.84}
        onPress={() => router.push('/analysis')}
      >
        <Card compact style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <FinancialHealthRing score={verdict.score} status={verdict.headline} color={tone} size={74} thickness={7} />
          <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
            <AppText variant="headline" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{verdict.headline}</AppText>
            <AppText variant="caption" numberOfLines={2}>{verdict.detail}</AppText>
            <HealthDeltaChip delta={delta} />
          </View>
          <AppIcon name="chevron-right" size={17} color={colors.textSecondary} />
        </Card>
      </PressableScale>
    </Animated.View>
  );

  const obligationsRow = (
    <Animated.View entering={enterStagger(4)} style={{ gap: spacing.xs }}>
      <SectionHeading title="Target & kewajiban" />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Buka tabungan"
          dimTo={0.84}
          containerStyle={{ flex: 1 }}
          onPress={() => router.push('/savings')}
        >
          <Card compact style={{ gap: 4, minHeight: 84 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ width: 26, height: 26, borderRadius: radius.xs, backgroundColor: colors.infoSoft, alignItems: 'center', justifyContent: 'center' }}>
                <AppIcon name="savings" size={14} color={colors.info} />
              </View>
              <AppIcon name="chevron-right" size={14} color={colors.textTertiary} />
            </View>
            <AppText variant="micro">Tabungan dialokasikan</AppText>
            <FinancialAmount value={summary.savingsAllocated} variant="headline" adjustsFontSizeToFit numberOfLines={1} style={{ color: colors.info }} />
          </Card>
        </PressableScale>

        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Buka utang dan piutang"
          dimTo={0.84}
          containerStyle={{ flex: 1 }}
          onPress={() => router.push('/debts')}
        >
          <Card compact style={{ gap: 4, minHeight: 84 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ width: 26, height: 26, borderRadius: radius.xs, backgroundColor: colors.warningSoft, alignItems: 'center', justifyContent: 'center' }}>
                <AppIcon name="debts" size={14} color={colors.warning} />
              </View>
              <AppIcon name="chevron-right" size={14} color={colors.textTertiary} />
            </View>
            <AppText variant="micro">Utang aktif</AppText>
            <FinancialAmount value={summary.activeDebt} variant="headline" adjustsFontSizeToFit numberOfLines={1} style={{ color: colors.warning }} />
          </Card>
        </PressableScale>
      </View>
    </Animated.View>
  );

  const accountsCard = (
    <Animated.View entering={enterStagger(5)} style={{ gap: spacing.xs }}>
      <SectionHeading
        title="Rekening"
        action={(
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Lihat semua rekening"
            hitSlop={8}
            onPress={() => router.push('/accounts')}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 30 }}
          >
            <AppText variant="caption" style={{ color: colors.accentPrimary, fontFamily: font.semibold }}>Semua ({accounts.length})</AppText>
            <AppIcon name="chevron-right" size={14} color={colors.accentPrimary} />
          </PressableScale>
        )}
      />
      <Card compact style={{ paddingVertical: 4 }}>
        {accounts.slice(0, 4).map((account, index) => (
          <View key={account.id}>
            {index ? <View style={{ height: 1, backgroundColor: colors.borderSubtle, marginLeft: 48 }} /> : null}
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={`Atur saldo ${account.name}`}
              onPress={() => router.push({ pathname: '/account/[id]', params: { id: account.id } })}
              style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 }}
            >
              <AccountIcon name={account.name} type={account.type} size={34} />
              <AppText variant="headline" numberOfLines={1} style={{ flex: 1 }}>{account.name}</AppText>
              <FinancialAmount value={account.balance} variant="headline" adjustsFontSizeToFit numberOfLines={1} style={{ maxWidth: '45%' }} />
            </PressableScale>
          </View>
        ))}
      </Card>
    </Animated.View>
  );

  return (
    <ScreenScaffold>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        bounces={false}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[contentStyle, { paddingBottom: scrollPadding, gap: metrics.sectionGap }]}
      >
        <PageHeader
          embedded
          eyebrow={formatMonthLabel(monthKey())}
          title="Ringkasan"
          subtitle={`${greeting()}. Kondisi arus uangmu bulan ini.`}
          action={(
            <>
              <GlassIconButton
                icon={urgentNotifications > 0 ? 'bell-ring' : 'bell'}
                color={urgentNotifications > 0 ? colors.negative : colors.textPrimary}
                label="Buka notifikasi"
                badgeCount={unreadNotifications}
                badgeTone={urgentNotifications > 0 ? 'danger' : 'accent'}
                onPress={() => router.push('/notifications')}
              />
              <GlassIconButton
                icon="chart-bar"
                color={colors.textPrimary}
                label="Buka analisis grafik"
                onPress={() => router.push('/analysis')}
              />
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
            </>
          )}
        />

        {metrics.isWide ? (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md }}>
            <View style={{ flex: 5, minWidth: 0, gap: metrics.sectionGap }}>
              {heroCard}
              {quickActionsCard}
              {obligationsRow}
              {accountsCard}
            </View>
            <View style={{ flex: 7, minWidth: 0, gap: metrics.sectionGap }}>
              {cashflowCard}
              <BudgetHealthSection health={budgetHealth} />
              {healthCard}
              <SmartInsight insights={insights} onPress={() => router.push('/analysis')} />
              <TopSpending insights={insights} onPress={() => router.push('/analysis')} />
            </View>
          </View>
        ) : (
          <>
            {heroCard}
            {quickActionsCard}
            {cashflowCard}
            <BudgetHealthSection health={budgetHealth} />
            {healthCard}
            <SmartInsight insights={insights} onPress={() => router.push('/analysis')} />
            <TopSpending insights={insights} onPress={() => router.push('/analysis')} />
            {obligationsRow}
            {accountsCard}
          </>
        )}
      </ScrollView>

      <FloatingActionButton label="Catat" onPress={() => router.push('/add-transaction')} />
    </ScreenScaffold>
  );
}
