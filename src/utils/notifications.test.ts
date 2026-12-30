import type { Debt, SavingsGoal } from '@/database/types';
import { evaluateBudgetHealth } from './budget-health';
import {
  DEFAULT_NOTIFICATION_PREFS,
  evaluateNotifications,
  normalizeNotificationPrefs,
  summarizeNotificationPrefs,
  type NotificationPrefs,
} from './notifications';

const TODAY = '2026-11-25';

function makeHealth(overrides: Partial<Parameters<typeof evaluateBudgetHealth>[0]> = {}) {
  return evaluateBudgetHealth({
    asOf: TODAY,
    availableBalance: 2_500_000,
    firstRecordDate: '2026-10-25',
    recentExpense: 1_500_000,
    ...overrides,
  });
}

function makeDebt(overrides: Partial<Debt> = {}): Debt {
  return {
    id: 'debt-1',
    person_name: 'Budi',
    type: 'RECEIVABLE',
    principal_amount: 1_000_000,
    paid_amount: 0,
    remaining_amount: 1_000_000,
    due_date: '2026-11-26',
    note: null,
    ...overrides,
  };
}

function makeGoal(overrides: Partial<SavingsGoal> = {}): SavingsGoal {
  return {
    id: 'goal-1',
    name: 'Dana Darurat',
    target_amount: 5_000_000,
    current_amount: 1_000_000,
    deadline: null,
    note: null,
    ...overrides,
  };
}

describe('evaluateNotifications', () => {
  it('returns empty list when notifications are disabled', () => {
    const items = evaluateNotifications({
      today: TODAY,
      debts: [makeDebt({ due_date: '2026-11-20' })],
      savings: [makeGoal()],
      lastSavingsDepositByGoal: {},
      budgetHealth: makeHealth({ availableBalance: 0 }),
      prefs: { ...DEFAULT_NOTIFICATION_PREFS, enabled: false },
      readIds: new Set(),
    });
    expect(items).toEqual([]);
  });

  it('flags overdue, due-today, and upcoming receivables/debts while ignoring settled ones', () => {
    const items = evaluateNotifications({
      today: TODAY,
      debts: [
        makeDebt({ id: 'd-over', person_name: 'Raka', due_date: '2026-11-23', type: 'RECEIVABLE' }),
        makeDebt({ id: 'd-today', person_name: 'Siti', due_date: TODAY, type: 'DEBT' }),
        makeDebt({ id: 'd-soon', person_name: 'Andi', due_date: '2026-11-28', type: 'RECEIVABLE' }),
        makeDebt({ id: 'd-far', person_name: 'Joko', due_date: '2026-12-15', type: 'RECEIVABLE' }),
        makeDebt({ id: 'd-paid', person_name: 'Lunas', due_date: '2026-11-20', remaining_amount: 0 }),
      ],
      savings: [],
      lastSavingsDepositByGoal: {},
      budgetHealth: makeHealth(),
      prefs: { ...DEFAULT_NOTIFICATION_PREFS, safetyAlerts: false, savingsReminders: false, dueLeadDays: 3 },
      readIds: new Set(),
    });

    expect(items.map((item) => item.id)).toEqual([
      'due:d-over:overdue:2026-11-23',
      'due:d-today:today:2026-11-25',
      'due:d-soon:soon:2026-11-28',
    ]);
    expect(items[0].severity).toBe('urgent');
    expect(items[0].meta).toBe('Lewat 2 hari');
    expect(items[1].severity).toBe('urgent');
    expect(items[1].title).toContain('Utang ke Siti');
    expect(items[2].severity).toBe('warning');
    expect(items[2].meta).toBe('3 hari lagi');
    expect(items[0].maskedBody).not.toContain('1.000.000');
  });

  it('alerts when available balance drops below safety floor or runway is critically low', () => {
    const items = evaluateNotifications({
      today: TODAY,
      debts: [],
      savings: [],
      lastSavingsDepositByGoal: {},
      budgetHealth: makeHealth({ availableBalance: 300_000, recentExpense: 3_000_000 }),
      prefs: { ...DEFAULT_NOTIFICATION_PREFS, minSafeBalance: 500_000, minRunwayDays: 7 },
      readIds: new Set(),
    });

    const ids = items.map((item) => item.id);
    expect(ids).toContain('safety:min-balance:500000');
    expect(ids).toContain('safety:runway-low:7:2026-11');
    expect(items.every((item) => item.severity === 'urgent')).toBe(true);
  });

  it('alerts for overdue/upcoming savings deadlines and stale savings cadence', () => {
    const items = evaluateNotifications({
      today: TODAY,
      debts: [],
      savings: [
        makeGoal({ id: 'g-deadline', name: 'Laptop', deadline: '2026-11-30' }),
        makeGoal({ id: 'g-stale', name: 'Liburan', deadline: null }),
        makeGoal({ id: 'g-fresh', name: 'Baru Diisi', deadline: null }),
        makeGoal({ id: 'g-done', name: 'Tercapai', current_amount: 5_000_000 }),
      ],
      lastSavingsDepositByGoal: {
        'g-stale': '2026-11-10',
        'g-fresh': '2026-11-23',
      },
      budgetHealth: makeHealth(),
      prefs: { ...DEFAULT_NOTIFICATION_PREFS, dueReminders: false, safetyAlerts: false, savingsCadenceDays: 7 },
      readIds: new Set(),
    });

    expect(items.map((item) => item.id)).toEqual([
      'savings:g-deadline:deadline:2026-11-30',
      'savings:g-stale:cadence:7:2',
    ]);
    expect(items[0].severity).toBe('warning');
    expect(items[1].severity).toBe('info');
    expect(items[1].meta).toBe('15 hari lalu');
  });

  it('orders unread before read and respects normalizeNotificationPrefs defaults', () => {
    const normalized = normalizeNotificationPrefs({ dueLeadDays: 99 as unknown as NotificationPrefs['dueLeadDays'], minSafeBalance: -10 });
    expect(normalized.dueLeadDays).toBe(3);
    expect(normalized.minSafeBalance).toBe(500_000);
    expect(summarizeNotificationPrefs(normalized)).toContain('H-3');

    const items = evaluateNotifications({
      today: TODAY,
      debts: [
        makeDebt({ id: 'd-read', person_name: 'A', due_date: '2026-11-20' }),
        makeDebt({ id: 'd-unread', person_name: 'B', due_date: '2026-11-27' }),
      ],
      savings: [],
      lastSavingsDepositByGoal: {},
      budgetHealth: makeHealth(),
      prefs: { ...DEFAULT_NOTIFICATION_PREFS, safetyAlerts: false, savingsReminders: false },
      readIds: new Set(['due:d-read:overdue:2026-11-20']),
    });

    expect(items[0].id).toBe('due:d-unread:soon:2026-11-27');
    expect(items[0].read).toBe(false);
    expect(items[1].id).toBe('due:d-read:overdue:2026-11-20');
    expect(items[1].read).toBe(true);
  });
});
