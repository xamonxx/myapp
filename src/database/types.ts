export type Account = {
  id: string;
  name: string;
  type: 'CASH' | 'BANK' | 'EWALLET' | 'OTHER';
  opening_balance: number;
  balance: number;
};

export type Category = { id: string; name: string; type: 'INCOME' | 'EXPENSE'; icon: string; color: string };
export type TransactionType = 'INCOME' | 'EXPENSE';

export type TransactionItem = {
  id: string;
  amount: number;
  type: TransactionType;
  transaction_kind: string;
  date: string;
  note: string | null;
  account_name: string;
  category_name: string | null;
};

export type Debt = {
  id: string;
  person_name: string;
  type: 'DEBT' | 'RECEIVABLE';
  principal_amount: number;
  paid_amount: number;
  remaining_amount: number;
  due_date: string | null;
  note: string | null;
};

export type DebtPayment = { id: string; amount: number; payment_date: string; account_name: string; note: string | null };

export type SavingsGoal = {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  deadline: string | null;
  note: string | null;
};

export type DashboardSummary = {
  availableBalance: number;
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  netCashflow: number;
  activeDebt: number;
  receivable: number;
  savingsAllocated: number;
  cashflowSeries: { day: string; income: number; expense: number }[];
  recentTransactions: TransactionItem[];
};

export type BackupPayload = {
  app: 'Arus';
  backupVersion: 1;
  schemaVersion: number;
  createdAt: string;
  currency: 'IDR';
  data: Record<string, Record<string, unknown>[]>;
};
