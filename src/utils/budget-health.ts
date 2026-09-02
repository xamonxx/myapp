import { daysInMonth, isoDaysAgo } from './date';

export type BudgetHealthInput = {
  asOf: string;
  availableBalance: number;
  firstRecordDate: string | null;
  recentExpense: number;
};

export type BudgetHealth = ReturnType<typeof evaluateBudgetHealth>;

/** Use complete calendar days, including days with no spending. */
export function evaluateBudgetHealth(input: BudgetHealthInput) {
  const { asOf, availableBalance, firstRecordDate, recentExpense } = input;
  const historyDays = firstRecordDate
    ? Math.max(0, Math.min(30, Math.round((Date.parse(asOf) - Date.parse(firstRecordDate)) / 86_400_000)))
    : 0;
  const averageDailyExpense = historyDays > 0 ? recentExpense / historyDays : 0;
  const daysToMonthEnd = daysInMonth(asOf.slice(0, 7)) - Number(asOf.slice(8, 10)) + 1;
  const dailyAllowance = Math.floor(Math.max(0, availableBalance) / daysToMonthEnd);
  const base = { asOf, availableBalance, historyDays, averageDailyExpense, daysToMonthEnd, dailyAllowance };
  if (availableBalance <= 0) return { ...base, status: 'empty' as const, runwayDays: 0, safeThrough: null };
  if (historyDays < 7) return { ...base, status: 'insufficient' as const, runwayDays: null, safeThrough: null };
  if (averageDailyExpense <= 0) return { ...base, status: 'no-expense' as const, runwayDays: null, safeThrough: null };

  // Cap distant projections: a precise date years away would imply false certainty.
  const runwayDays = Math.min(365, Math.floor(availableBalance / averageDailyExpense));
  const safeThrough = runwayDays > 0 ? isoDaysAgo(-(runwayDays - 1), asOf) : null;
  return { ...base, status: 'estimated' as const, runwayDays, safeThrough };
}
