import type { FinanceRepository } from '@/database/repository';
import { formatMoney } from '@/utils/currency';
import type { AgentAction, FinancialContextSnapshot } from './types';
import { validateAgentAction } from './agent-contract';

type ActionRepository = Pick<
  FinanceRepository,
  | 'addTransaction'
  | 'transfer'
  | 'recordExternalTransfer'
  | 'addAccount'
  | 'addCategory'
  | 'addDebt'
  | 'payDebt'
  | 'addSavingsGoal'
  | 'contributeSavings'
  | 'adjustAccountBalance'
>;

function accountName(snapshot: FinancialContextSnapshot | null | undefined, id: string) {
  return snapshot?.accounts.find((account) => account.id === id)?.name ?? id;
}

function categoryName(snapshot: FinancialContextSnapshot | null | undefined, id: string) {
  return snapshot?.categories.find((category) => category.id === id)?.name ?? id;
}

export function describeAgentAction(action: AgentAction, snapshot?: FinancialContextSnapshot | null) {
  if (action.type === 'create_transaction') {
    const direction = action.transactionType === 'INCOME' ? 'Pemasukan' : 'Pengeluaran';
    return `${direction} ${formatMoney(action.amount)} di ${accountName(snapshot, action.accountId)} untuk ${categoryName(snapshot, action.categoryId)}.`;
  }
  if (action.type === 'create_transfer') {
    return `Transfer ${formatMoney(action.amount)} dari ${accountName(snapshot, action.sourceAccountId)} ke ${accountName(snapshot, action.destinationAccountId)}.`;
  }
  if (action.type === 'create_external_transfer') {
    const fee = action.fee ? ` ditambah biaya ${formatMoney(action.fee)}` : '';
    return `Transfer ${formatMoney(action.amount)} dari ${accountName(snapshot, action.sourceAccountId)} ke ${action.recipient.account_holder}${fee}.`;
  }
  if (action.type === 'create_account') {
    return `Buat rekening ${action.name} dengan saldo awal ${formatMoney(action.openingBalance)}.`;
  }
  if (action.type === 'create_category') {
    return `Buat kategori ${action.transactionType === 'INCOME' ? 'pemasukan' : 'pengeluaran'}: ${action.name}.`;
  }
  if (action.type === 'create_debt_or_receivable') {
    return `Buat ${action.debtType === 'DEBT' ? 'utang' : 'piutang'} ${action.personName} sebesar ${formatMoney(action.amount)}.`;
  }
  if (action.type === 'pay_debt_or_receivable') {
    const receivable = snapshot?.receivables.find((item) => item.id === action.debtId);
    const debt = snapshot?.debts.find((item) => item.id === action.debtId);
    if (receivable) {
      return `Catat penerimaan piutang dari ${receivable.person_name} sebesar ${formatMoney(action.amount)} ke ${accountName(snapshot, action.accountId)}.`;
    }
    if (debt) {
      return `Catat pembayaran utang ke ${debt.person_name} sebesar ${formatMoney(action.amount)} dari ${accountName(snapshot, action.accountId)}.`;
    }
    return `Catat pembayaran ${formatMoney(action.amount)} dari ${accountName(snapshot, action.accountId)}.`;
  }
  if (action.type === 'create_savings_goal') {
    return `Buat target tabungan ${action.name} sebesar ${formatMoney(action.targetAmount)}.`;
  }
  if (action.type === 'contribute_savings') {
    const goal = snapshot?.savingsGoals.find((item) => item.id === action.goalId);
    const goalLabel = goal ? `target ${goal.name}` : 'target tabungan';
    return `${action.contributionType === 'DEPOSIT' ? 'Setor' : 'Tarik'} ${formatMoney(action.amount)} untuk ${goalLabel}.`;
  }
  return `Sesuaikan saldo ${accountName(snapshot, action.accountId)} menjadi ${formatMoney(action.targetBalance)}.`;
}

type ActionBatch = {
  runAtomically(task: (repository: ActionRepository) => Promise<void>): Promise<void>;
};

export async function runAgentActions(batch: ActionBatch, actions: AgentAction[]) {
  const normalized = actions.map(validateAgentAction);
  await batch.runAtomically(async (repository) => {
    for (const action of normalized) {
      if (action.type === 'create_transaction') {
        await repository.addTransaction({
          accountId: action.accountId,
          categoryId: action.categoryId,
          amount: action.amount,
          type: action.transactionType,
          date: action.date,
          note: action.note,
        });
      } else if (action.type === 'create_transfer') {
        await repository.transfer(action);
      } else if (action.type === 'create_external_transfer') {
        await repository.recordExternalTransfer(action);
      } else if (action.type === 'create_account') {
        await repository.addAccount({
          name: action.name,
          type: action.accountType,
          openingBalance: action.openingBalance,
        });
      } else if (action.type === 'create_category') {
        await repository.addCategory({
          name: action.name,
          type: action.transactionType,
          icon: action.icon,
          color: action.color,
        });
      } else if (action.type === 'create_debt_or_receivable') {
        await repository.addDebt({
          personName: action.personName,
          type: action.debtType,
          amount: action.amount,
          dueDate: action.dueDate,
          note: action.note,
        });
      } else if (action.type === 'pay_debt_or_receivable') {
        await repository.payDebt(action);
      } else if (action.type === 'create_savings_goal') {
        await repository.addSavingsGoal(action);
      } else if (action.type === 'contribute_savings') {
        await repository.contributeSavings({
          goalId: action.goalId,
          accountId: action.accountId,
          amount: action.amount,
          type: action.contributionType,
          date: action.date,
          note: action.note,
        });
      } else {
        await repository.adjustAccountBalance(action);
      }
    }
  });
  return normalized.length;
}
