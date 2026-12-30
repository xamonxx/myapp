import type { Href } from 'expo-router';

import type { Debt, SavingsGoal } from '@/database/types';
import type { Glyph } from '@/theme/icons';
import type { BudgetHealth } from '@/utils/budget-health';
import { formatCompactMoney, formatMoney, MAX_AMOUNT } from '@/utils/currency';
import { formatDate } from '@/utils/date';

export type NotificationCategory = 'due' | 'safety' | 'savings';
export type NotificationSeverity = 'urgent' | 'warning' | 'info';

export type NotificationPrefs = {
  enabled: boolean;
  osPushEnabled: boolean;
  dueReminders: boolean;
  dueLeadDays: 1 | 3 | 7;
  safetyAlerts: boolean;
  minSafeBalance: number;
  minRunwayDays: 7 | 14 | 30;
  savingsReminders: boolean;
  savingsCadenceDays: 3 | 7 | 14 | 30;
  reminderHour: 8 | 9 | 19 | 20;
};

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  enabled: true,
  osPushEnabled: false,
  dueReminders: true,
  dueLeadDays: 3,
  safetyAlerts: true,
  minSafeBalance: 500_000,
  minRunwayDays: 7,
  savingsReminders: true,
  savingsCadenceDays: 7,
  reminderHour: 9,
};

export type AppNotification = {
  id: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  icon: Glyph;
  title: string;
  body: string;
  maskedBody: string;
  meta: string;
  route: Href;
  actionLabel: string;
  amount?: number;
  read: boolean;
};

export type NotificationEvaluationInput = {
  today: string;
  debts: Debt[];
  savings: SavingsGoal[];
  lastSavingsDepositByGoal: Record<string, string>;
  budgetHealth: BudgetHealth;
  prefs: NotificationPrefs;
  readIds: ReadonlySet<string>;
};

const MS_PER_DAY = 86_400_000;

function diffCalendarDays(fromIso: string, toIso: string) {
  const from = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const to = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  return Math.round((to - from) / MS_PER_DAY);
}

function pickOneOf<T extends number>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'number' && (allowed as readonly number[]).includes(value) ? (value as T) : fallback;
}

export function normalizeNotificationPrefs(raw: Partial<NotificationPrefs> | null | undefined): NotificationPrefs {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_NOTIFICATION_PREFS };
  const safeBalance =
    typeof raw.minSafeBalance === 'number' && Number.isFinite(raw.minSafeBalance) && raw.minSafeBalance >= 0
      ? Math.min(MAX_AMOUNT, Math.round(raw.minSafeBalance))
      : DEFAULT_NOTIFICATION_PREFS.minSafeBalance;

  return {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : DEFAULT_NOTIFICATION_PREFS.enabled,
    osPushEnabled: typeof raw.osPushEnabled === 'boolean' ? raw.osPushEnabled : DEFAULT_NOTIFICATION_PREFS.osPushEnabled,
    dueReminders: typeof raw.dueReminders === 'boolean' ? raw.dueReminders : DEFAULT_NOTIFICATION_PREFS.dueReminders,
    dueLeadDays: pickOneOf(raw.dueLeadDays, [1, 3, 7] as const, DEFAULT_NOTIFICATION_PREFS.dueLeadDays),
    safetyAlerts: typeof raw.safetyAlerts === 'boolean' ? raw.safetyAlerts : DEFAULT_NOTIFICATION_PREFS.safetyAlerts,
    minSafeBalance: safeBalance,
    minRunwayDays: pickOneOf(raw.minRunwayDays, [7, 14, 30] as const, DEFAULT_NOTIFICATION_PREFS.minRunwayDays),
    savingsReminders:
      typeof raw.savingsReminders === 'boolean' ? raw.savingsReminders : DEFAULT_NOTIFICATION_PREFS.savingsReminders,
    savingsCadenceDays: pickOneOf(
      raw.savingsCadenceDays,
      [3, 7, 14, 30] as const,
      DEFAULT_NOTIFICATION_PREFS.savingsCadenceDays,
    ),
    reminderHour: pickOneOf(raw.reminderHour, [8, 9, 19, 20] as const, DEFAULT_NOTIFICATION_PREFS.reminderHour),
  };
}

const SEVERITY_RANK: Record<NotificationSeverity, number> = {
  urgent: 0,
  warning: 1,
  info: 2,
};

/**
 * Mengevaluasi seluruh notifikasi aktif secara deterministik langsung dari ledger lokal.
 * Tidak menyimpan duplikat notifikasi yang bisa basi: saat piutang lunas, saldo aman,
 * atau tabungan diisi, pengingat terkait otomatis terselesaikan.
 */
export function evaluateNotifications(input: NotificationEvaluationInput): AppNotification[] {
  const { today, debts, savings, lastSavingsDepositByGoal, budgetHealth, prefs, readIds } = input;
  if (!prefs.enabled) return [];

  const items: AppNotification[] = [];

  // 1. Utang & Piutang Jatuh Tempo
  if (prefs.dueReminders) {
    for (const debt of debts) {
      if (debt.remaining_amount <= 0 || !debt.due_date) continue;
      const daysUntilDue = diffCalendarDays(today, debt.due_date);
      if (daysUntilDue === null || daysUntilDue > prefs.dueLeadDays) continue;

      const isReceivable = debt.type === 'RECEIVABLE';
      const roleLabel = isReceivable ? 'Piutang' : 'Utang';
      const personPhrase = isReceivable ? `dari ${debt.person_name}` : `ke ${debt.person_name}`;
      const amountLabel = formatMoney(debt.remaining_amount);

      let severity: NotificationSeverity;
      let statusKey: string;
      let meta: string;
      let title: string;

      if (daysUntilDue < 0) {
        const overdueDays = Math.abs(daysUntilDue);
        severity = 'urgent';
        statusKey = `overdue:${debt.due_date}`;
        meta = `Lewat ${overdueDays} hari`;
        title = `${roleLabel} ${personPhrase} melewati jatuh tempo`;
      } else if (daysUntilDue === 0) {
        severity = 'urgent';
        statusKey = `today:${debt.due_date}`;
        meta = 'Jatuh tempo hari ini';
        title = `${roleLabel} ${personPhrase} jatuh tempo hari ini`;
      } else {
        severity = 'warning';
        statusKey = `soon:${debt.due_date}`;
        meta = daysUntilDue === 1 ? 'Besok jatuh tempo' : `${daysUntilDue} hari lagi`;
        title = `${roleLabel} ${personPhrase} segera jatuh tempo`;
      }

      const id = `due:${debt.id}:${statusKey}`;
      items.push({
        id,
        category: 'due',
        severity,
        icon: 'debts',
        title,
        body: `Sisa ${amountLabel} · Jatuh tempo ${formatDate(debt.due_date)}.`,
        maskedBody: `Nominal disembunyikan · Jatuh tempo ${formatDate(debt.due_date)}.`,
        meta,
        route: { pathname: '/debt/[id]', params: { id: debt.id } },
        actionLabel: isReceivable ? 'Cek piutang' : 'Cek utang',
        amount: debt.remaining_amount,
        read: readIds.has(id),
      });
    }
  }

  // 2. Batas Keamanan Keuangan (Saldo Minimum & Daya Tahan / Runway)
  if (prefs.safetyAlerts) {
    const balance = budgetHealth.availableBalance;

    if (balance <= 0) {
      const id = `safety:balance-empty:${today}`;
      items.push({
        id,
        category: 'safety',
        severity: 'urgent',
        icon: 'alert-triangle',
        title: 'Saldo tersedia sudah habis',
        body: 'Tidak ada saldo aktif yang tersedia untuk transaksi harian.',
        maskedBody: 'Saldo aktif berada pada batas kritis. Periksa rekeningmu.',
        meta: 'Kritis',
        route: '/accounts',
        actionLabel: 'Atur rekening',
        amount: balance,
        read: readIds.has(id),
      });
    } else if (prefs.minSafeBalance > 0 && balance <= prefs.minSafeBalance) {
      const id = `safety:min-balance:${prefs.minSafeBalance}`;
      items.push({
        id,
        category: 'safety',
        severity: 'urgent',
        icon: 'shield',
        title: 'Saldo di bawah batas keamanan',
        body: `Saldo tersedia ${formatMoney(balance)}, di bawah batas aman ${formatCompactMoney(prefs.minSafeBalance)}.`,
        maskedBody: 'Saldo tersedia turun di bawah batas keamanan yang kamu tetapkan.',
        meta: 'Di bawah batas',
        route: '/analysis',
        actionLabel: 'Lihat analisis',
        amount: balance,
        read: readIds.has(id),
      });
    } else if (prefs.minSafeBalance > 0 && balance <= Math.round(prefs.minSafeBalance * 1.2)) {
      const id = `safety:near-min-balance:${prefs.minSafeBalance}`;
      items.push({
        id,
        category: 'safety',
        severity: 'warning',
        icon: 'shield',
        title: 'Saldo mendekati batas aman',
        body: `Saldo tersedia ${formatMoney(balance)}, mendekati batas aman ${formatCompactMoney(prefs.minSafeBalance)}.`,
        maskedBody: 'Saldo tersedia mendekati batas aman keuanganmu.',
        meta: 'Waspada',
        route: '/analysis',
        actionLabel: 'Lihat analisis',
        amount: balance,
        read: readIds.has(id),
      });
    }

    if (budgetHealth.status === 'estimated' && budgetHealth.runwayDays !== null) {
      const runway = budgetHealth.runwayDays;
      if (runway < prefs.minRunwayDays) {
        const id = `safety:runway-low:${prefs.minRunwayDays}:${today.slice(0, 7)}`;
        items.push({
          id,
          category: 'safety',
          severity: runway <= 3 ? 'urgent' : 'warning',
          icon: 'calendar-clock',
          title: `Daya tahan saldo tinggal ${runway} hari`,
          body: `Dengan laju keluar ${formatCompactMoney(Math.ceil(budgetHealth.averageDailyExpense))}/hari, saldo di bawah ambang aman ${prefs.minRunwayDays} hari.`,
          maskedBody: `Estimasi daya tahan saldo berada di bawah ambang aman ${prefs.minRunwayDays} hari.`,
          meta: `Runway ${runway} hr`,
          route: '/analysis',
          actionLabel: 'Cek arus kas',
          read: readIds.has(id),
        });
      } else if (runway < budgetHealth.daysToMonthEnd) {
        const id = `safety:runway-month:${today.slice(0, 7)}`;
        items.push({
          id,
          category: 'safety',
          severity: 'warning',
          icon: 'calendar-clock',
          title: 'Saldo rawan habis sebelum akhir bulan',
          body: `Daya tahan sekitar ${runway} hari, sedangkan bulan ini tersisa ${budgetHealth.daysToMonthEnd} hari.`,
          maskedBody: 'Estimasi daya tahan saldo lebih pendek dari sisa hari bulan ini.',
          meta: `Sisa ${budgetHealth.daysToMonthEnd} hr`,
          route: '/analysis',
          actionLabel: 'Cek daya tahan',
          read: readIds.has(id),
        });
      }
    }
  }

  // 3. Pengingat Mengisi Tabungan & Tenggat Target
  if (prefs.savingsReminders) {
    for (const goal of savings) {
      const remaining = Math.max(0, goal.target_amount - goal.current_amount);
      if (remaining <= 0) continue;

      const lastDeposit = lastSavingsDepositByGoal[goal.id] ?? null;
      const daysSinceDeposit = lastDeposit ? diffCalendarDays(lastDeposit, today) : null;
      const daysToDeadline = goal.deadline ? diffCalendarDays(today, goal.deadline) : null;

      if (daysToDeadline !== null && daysToDeadline <= 14) {
        const isPast = daysToDeadline < 0;
        const severity: NotificationSeverity = isPast || daysToDeadline <= 3 ? 'urgent' : 'warning';
        const statusKey = isPast ? `past:${goal.deadline}` : `deadline:${goal.deadline}`;
        const id = `savings:${goal.id}:${statusKey}`;
        const meta = isPast
          ? `Lewat ${Math.abs(daysToDeadline)} hari`
          : daysToDeadline === 0
            ? 'Tenggat hari ini'
            : `${daysToDeadline} hari lagi`;

        items.push({
          id,
          category: 'savings',
          severity,
          icon: 'target',
          title: isPast ? `Tenggat tabungan ${goal.name} terlewat` : `Tenggat tabungan ${goal.name} mendekat`,
          body: `Kurang ${formatMoney(remaining)} lagi untuk mencapai target ${formatCompactMoney(goal.target_amount)}.`,
          maskedBody: `Target tabungan ${goal.name} belum tercapai (${meta.toLowerCase()}).`,
          meta,
          route: { pathname: '/savings/[id]', params: { id: goal.id } },
          actionLabel: 'Isi tabungan',
          amount: remaining,
          read: readIds.has(id),
        });
        continue;
      }

      if (daysSinceDeposit === null || daysSinceDeposit >= prefs.savingsCadenceDays) {
        const bucket = daysSinceDeposit === null ? 'initial' : String(Math.floor(daysSinceDeposit / prefs.savingsCadenceDays));
        const id = `savings:${goal.id}:cadence:${prefs.savingsCadenceDays}:${bucket}`;
        const progressPercent = Math.min(99, Math.round((goal.current_amount / goal.target_amount) * 100));
        const meta = daysSinceDeposit === null ? 'Belum diisi' : `${daysSinceDeposit} hari lalu`;

        items.push({
          id,
          category: 'savings',
          severity: 'info',
          icon: 'savings',
          title: `Waktunya isi tabungan ${goal.name}`,
          body:
            daysSinceDeposit === null
              ? `Baru terkumpul ${progressPercent}% · Kurang ${formatMoney(remaining)} menuju target.`
              : `Terakhir diisi ${daysSinceDeposit} hari lalu (${progressPercent}%) · Kurang ${formatCompactMoney(remaining)}.`,
          maskedBody:
            daysSinceDeposit === null
              ? `Target ${goal.name} siap menerima setoran pertama (${progressPercent}%).`
              : `Terakhir diisi ${daysSinceDeposit} hari lalu · Progres saat ini ${progressPercent}%.`,
          meta,
          route: { pathname: '/savings/[id]', params: { id: goal.id } },
          actionLabel: 'Isi tabungan',
          amount: remaining,
          read: readIds.has(id),
        });
      }
    }
  }

  return items.sort((a, b) => {
    if (a.read !== b.read) return a.read ? 1 : -1;
    const rankDiff = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (rankDiff !== 0) return rankDiff;
    return a.title.localeCompare(b.title, 'id-ID');
  });
}

export function formatCadenceLabel(days: NotificationPrefs['savingsCadenceDays']) {
  if (days === 3) return '3 hari';
  if (days === 7) return 'Mingguan';
  if (days === 14) return '2 mingguan';
  return 'Bulanan';
}

export function summarizeNotificationPrefs(prefs: NotificationPrefs, hideAmounts = false) {
  if (!prefs.enabled) return 'Notifikasi nonaktif';
  const parts: string[] = [];
  if (prefs.dueReminders) parts.push(`Jatuh tempo H-${prefs.dueLeadDays}`);
  if (prefs.safetyAlerts && prefs.minSafeBalance > 0) {
    parts.push(hideAmounts ? 'Batas aman aktif' : `Aman ${formatCompactMoney(prefs.minSafeBalance)}`);
  }
  if (prefs.savingsReminders) parts.push(`Tabungan ${formatCadenceLabel(prefs.savingsCadenceDays).toLowerCase()}`);
  return parts.length ? parts.join(' · ') : 'Aktif · semua pengingat dimatikan';
}
