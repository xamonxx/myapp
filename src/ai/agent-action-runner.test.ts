import { describeAgentAction, runAgentActions } from './agent-action-runner';
import type { AgentAction, FinancialContextSnapshot } from './types';

function repository() {
  const actions = {
    addTransaction: jest.fn(async () => undefined),
    transfer: jest.fn(async () => 'transfer-id'),
    recordExternalTransfer: jest.fn(async () => 'external-id'),
    addAccount: jest.fn(async () => 'account-id'),
    addCategory: jest.fn(async () => 'category-id'),
    addDebt: jest.fn(async () => undefined),
    payDebt: jest.fn(async () => undefined),
    addSavingsGoal: jest.fn(async () => undefined),
    contributeSavings: jest.fn(async () => undefined),
    adjustAccountBalance: jest.fn(async () => 50000),
  };
  return {
    ...actions,
    runAtomically: async (task: (repo: typeof actions) => Promise<void>) => task(actions),
  };
}

describe('runAgentActions', () => {
  it('menjalankan transaksi biasa lewat FinanceRepository contract', async () => {
    const repo = repository();
    await runAgentActions(repo, [{
      type: 'create_transaction',
      accountId: 'bca',
      categoryId: 'food',
      amount: 35000,
      transactionType: 'EXPENSE',
      date: '2026-09-14',
      note: 'Makan siang',
    }]);

    expect(repo.addTransaction).toHaveBeenCalledWith({
      accountId: 'bca',
      categoryId: 'food',
      amount: 35000,
      type: 'EXPENSE',
      date: '2026-09-14',
      note: 'Makan siang',
    });
  });

  it('memetakan aksi tabungan dan saldo ke method domain yang benar', async () => {
    const repo = repository();
    await runAgentActions(repo, [
      { type: 'contribute_savings', goalId: 'laptop', accountId: 'bca', amount: 100000, contributionType: 'DEPOSIT', date: '2026-09-14' },
      { type: 'adjust_account_balance', accountId: 'bca', targetBalance: 900000, date: '2026-09-14' },
    ]);

    expect(repo.contributeSavings).toHaveBeenCalledWith({ goalId: 'laptop', accountId: 'bca', amount: 100000, type: 'DEPOSIT', date: '2026-09-14', note: undefined });
    expect(repo.adjustAccountBalance).toHaveBeenCalledWith({ type: 'adjust_account_balance', accountId: 'bca', targetBalance: 900000, date: '2026-09-14', note: undefined, rationale: undefined });
  });

  it('menghentikan eksekusi ketika action invalid', async () => {
    const repo = repository();
    await expect(runAgentActions(repo, [{ type: 'create_account', name: 'Bank Baru', accountType: 'BANK', openingBalance: -1 } as AgentAction])).rejects.toThrow('openingBalance');
    expect(repo.addAccount).not.toHaveBeenCalled();
  });
});

describe('describeAgentAction', () => {
  it('menampilkan nama rekening dan kategori dari snapshot', () => {
    const snapshot = {
      accounts: [{ id: 'bca', name: 'BCA', type: 'BANK', opening_balance: 0, balance: 100000 }],
      categories: [{ id: 'food', name: 'Makanan', type: 'EXPENSE', icon: 'food', color: '#D06A42', is_system: 1 }],
    } as unknown as FinancialContextSnapshot;
    expect(describeAgentAction({
      type: 'create_transaction',
      accountId: 'bca',
      categoryId: 'food',
      amount: 35000,
      transactionType: 'EXPENSE',
      date: '2026-09-14',
    }, snapshot)).toContain('BCA');
    expect(describeAgentAction({
      type: 'create_transaction',
      accountId: 'bca',
      categoryId: 'food',
      amount: 35000,
      transactionType: 'EXPENSE',
      date: '2026-09-14',
    }, snapshot)).toContain('Makanan');
  });
});
