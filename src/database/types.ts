export type AccountType = 'CASH' | 'BANK' | 'EWALLET' | 'OTHER';

export type Account = {
  id: string;
  name: string;
  type: AccountType;
  opening_balance: number;
  balance: number;
};

export type Category = { id: string; name: string; type: 'INCOME' | 'EXPENSE'; icon: string; color: string };
export type TransactionType = 'INCOME' | 'EXPENSE';

export type RecipientDetails = { bank_name: string; account_number: string; account_holder: string };
export type TransferRecipient = RecipientDetails & { id: string };
export type SelectedRecipient = RecipientDetails & { id?: string };

export type TransactionItem = {
  id: string;
  amount: number;
  type: TransactionType;
  transaction_kind: string;
  date: string;
  created_at: string;
  note: string | null;
  account_name: string;
  account_balance_after: number;
  category_name: string | null;
  transfer_source_name?: string | null;
  transfer_bank_name?: string | null;
  transfer_account_number?: string | null;
  transfer_account_holder?: string | null;
  transfer_amount?: number | null;
  transfer_fee?: number | null;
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

export type DebtPayment = { id: string; amount: number; payment_date: string; created_at: string; account_name: string; note: string | null };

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
  recentTransactions: TransactionItem[];
};

export type CategorySpend = {
  /** ID kategori, atau 'COMMITMENT' untuk pengeluaran tanpa kategori seperti bayar utang. */
  key: string;
  name: string;
  icon: string;
  color: string;
  amount: number;
  previousAmount: number;
  /** Belanja pilihan pribadi. Pembayaran utang bernilai false karena itu kewajiban. */
  discretionary: boolean;
};

export type MonthlyInsights = {
  month: string;
  income: number;
  /** Seluruh uang keluar bulan ini di luar alokasi tabungan. */
  expense: number;
  previousExpense: number;
  categories: CategorySpend[];
  largestTransaction: { name: string; amount: number; date: string } | null;
  debtBurden: number;
  daysElapsed: number;
  daysInMonth: number;
};

export type FinancialInsights = MonthlyInsights & {
  /**
   * Potret bulan lalu yang dihitung dengan formula yang sama persis, sehingga
   * skor kesehatan bisa dibandingkan antar bulan tanpa mengarang selisih.
   */
  previous: MonthlyInsights | null;
};

export type TransactionFilter = {
  search?: string;
  /** `YYYY` untuk setahun, `YYYY-MM` untuk sebulan, null untuk seluruh waktu. */
  period?: string | null;
  type?: TransactionType | 'ALL' | 'TRANSFER';
  /** Batas baris. Dipakai pemanggil yang hanya butuh beberapa baris teratas. */
  limit?: number;
};

export type CashflowRange = '1B' | '3B' | '6B' | '1T';

/** `bucket` berisi YYYY-MM-DD untuk rentang harian, YYYY-MM untuk bulanan. */
export type CashflowPoint = { bucket: string; income: number; expense: number };

/** Satu hari pengeluaran pada kalender bulan berjalan untuk Heatmap intensitas. */
export type DailySpendingPoint = {
  date: string;
  dayOfMonth: number;
  /** 0 = Senin .. 6 = Minggu */
  weekday: number;
  /** 0..5 indeks minggu dalam bulan */
  weekIndex: number;
  amount: number;
  count: number;
};

export type BackupPayload = {
  app: 'Arus';
  backupVersion: 1;
  schemaVersion: number;
  createdAt: string;
  currency: 'IDR';
  data: Record<string, Record<string, unknown>[]>;
};
