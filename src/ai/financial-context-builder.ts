import type { FinanceRepository } from '@/database/repository';
import { todayIso } from '@/utils/date';
import type { FinancialContextSnapshot } from './types';

export async function buildFinancialContextSnapshot(repository: FinanceRepository): Promise<FinancialContextSnapshot> {
  const currentDate = todayIso();
  const [
    dashboard,
    budgetHealth,
    insights,
    accounts,
    categories,
    recentTransactions,
    debts,
    receivables,
    savingsGoals,
    transferRecipients,
  ] = await Promise.all([
    repository.getDashboard(),
    repository.getBudgetHealth(currentDate),
    repository.getInsights(),
    repository.listAccounts(),
    repository.listAllCategories(),
    repository.listTransactions({ limit: 30 }),
    repository.listDebts('DEBT'),
    repository.listDebts('RECEIVABLE'),
    repository.listSavings(),
    repository.listTransferRecipients(),
  ]);

  return {
    currency: 'IDR',
    currentDate,
    dashboard,
    budgetHealth,
    insights,
    accounts,
    categories,
    recentTransactions,
    debts,
    receivables,
    savingsGoals,
    transferRecipients,
  };
}
