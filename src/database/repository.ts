import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { monthKey } from '@/utils/date';
import type {
  Account,
  BackupPayload,
  Category,
  DashboardSummary,
  Debt,
  DebtPayment,
  SavingsGoal,
  TransactionItem,
  TransactionType,
} from './types';

const now = () => new Date().toISOString();
const id = () => Crypto.randomUUID();

function assertPositive(amount: number) {
  if (!Number.isSafeInteger(amount) || amount <= 0) throw new Error('Nominal harus lebih dari Rp0.');
}

export class FinanceRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  async getSetting(key: string) {
    const row = await this.db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', key);
    return row?.value ?? null;
  }

  async setSetting(key: string, value: string) {
    const timestamp = now();
    await this.db.runAsync(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      key,
      value,
      timestamp,
    );
  }

  async completeOnboarding(accountName: string, openingBalance: number) {
    if (!accountName.trim()) throw new Error('Nama rekening wajib diisi.');
    if (!Number.isSafeInteger(openingBalance) || openingBalance < 0) throw new Error('Saldo awal tidak valid.');
    const timestamp = now();
    await this.db.withExclusiveTransactionAsync(async (transaction) => {
      const accountId = id();
      await transaction.runAsync(
        `INSERT INTO accounts (id, name, type, opening_balance, currency, created_at, updated_at)
         VALUES (?, ?, 'CASH', ?, 'IDR', ?, ?)`,
        accountId,
        accountName.trim(),
        openingBalance,
        timestamp,
        timestamp,
      );
      const categories = [
        ['Gaji', 'INCOME', 'wallet', '#17745A'],
        ['Bonus', 'INCOME', 'gift', '#5A56A8'],
        ['Pendapatan lain', 'INCOME', 'plus-circle', '#146C53'],
        ['Makanan', 'EXPENSE', 'food', '#D06A42'],
        ['Transportasi', 'EXPENSE', 'car', '#3E6E9E'],
        ['Belanja', 'EXPENSE', 'shopping', '#B65A77'],
        ['Tagihan', 'EXPENSE', 'receipt', '#B86F16'],
        ['Hiburan', 'EXPENSE', 'movie', '#5A56A8'],
      ] as const;
      for (const [name, type, icon, color] of categories) {
        await transaction.runAsync(
          `INSERT INTO categories (id, name, type, icon, color, is_system, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
          id(),
          name,
          type,
          icon,
          color,
          timestamp,
          timestamp,
        );
      }
      await transaction.runAsync(
        `INSERT INTO settings (key, value, updated_at) VALUES ('onboarding_complete', 'true', ?)
         ON CONFLICT(key) DO UPDATE SET value = 'true', updated_at = excluded.updated_at`,
        timestamp,
      );
    });
  }

  async listAccounts() {
    return this.db.getAllAsync<Account>(`
      SELECT a.id, a.name, a.type, a.opening_balance,
        a.opening_balance + COALESCE(SUM(CASE
          WHEN t.type = 'INCOME' THEN t.amount
          WHEN t.type = 'EXPENSE' THEN -t.amount
          ELSE 0 END), 0) AS balance
      FROM accounts a
      LEFT JOIN transactions t ON t.account_id = a.id AND t.deleted_at IS NULL
      WHERE a.is_archived = 0
      GROUP BY a.id
      ORDER BY a.created_at ASC
    `);
  }

  async listCategories(type: TransactionType) {
    return this.db.getAllAsync<Category>(
      `SELECT id, name, type, icon, color FROM categories
       WHERE type = ? AND is_archived = 0 ORDER BY is_system DESC, name ASC`,
      type,
    );
  }

  async listTransactions(search = '') {
    const term = `%${search.trim()}%`;
    return this.db.getAllAsync<TransactionItem>(
      `SELECT t.id, t.amount, t.type, t.transaction_kind, t.date, t.note,
        a.name AS account_name, c.name AS category_name
       FROM transactions t
       JOIN accounts a ON a.id = t.account_id
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE t.deleted_at IS NULL
         AND (? = '%%' OR COALESCE(t.note, '') LIKE ? OR COALESCE(c.name, '') LIKE ? OR a.name LIKE ?)
       ORDER BY t.date DESC, t.created_at DESC LIMIT 500`,
      term,
      term,
      term,
      term,
    );
  }

  async addTransaction(input: {
    accountId: string;
    categoryId: string;
    amount: number;
    type: TransactionType;
    date: string;
    note?: string;
  }) {
    assertPositive(input.amount);
    const category = await this.db.getFirstAsync<{ type: TransactionType }>(
      'SELECT type FROM categories WHERE id = ? AND is_archived = 0',
      input.categoryId,
    );
    if (!category || category.type !== input.type) throw new Error('Kategori tidak cocok dengan jenis transaksi.');
    const timestamp = now();
    await this.db.runAsync(
      `INSERT INTO transactions
       (id, account_id, category_id, amount, type, transaction_kind, date, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'NORMAL', ?, ?, ?, ?)`,
      id(),
      input.accountId,
      input.categoryId,
      input.amount,
      input.type,
      input.date,
      input.note?.trim() || null,
      timestamp,
      timestamp,
    );
  }

  async getDashboard(): Promise<DashboardSummary> {
    const start = `${monthKey()}-01`;
    const balances = await this.db.getFirstAsync<{
      available_balance: number;
      monthly_income: number;
      monthly_expense: number;
    }>(
      `SELECT
        COALESCE((SELECT SUM(a.opening_balance) FROM accounts a WHERE a.is_archived = 0), 0)
          + COALESCE(SUM(CASE WHEN t.type = 'INCOME' THEN t.amount WHEN t.type = 'EXPENSE' THEN -t.amount ELSE 0 END), 0)
          AS available_balance,
        COALESCE(SUM(CASE WHEN t.type = 'INCOME' AND t.date >= ? THEN t.amount ELSE 0 END), 0) AS monthly_income,
        COALESCE(SUM(CASE WHEN t.type = 'EXPENSE' AND t.transaction_kind != 'SAVINGS_CONTRIBUTION' AND t.date >= ? THEN t.amount ELSE 0 END), 0)
          AS monthly_expense
       FROM transactions t WHERE t.deleted_at IS NULL`,
      start,
      start,
    );
    const savings = await this.db.getFirstAsync<{ total: number }>(
      `SELECT COALESCE(SUM(CASE WHEN type = 'DEPOSIT' THEN amount ELSE -amount END), 0) AS total FROM savings_contributions`,
    );
    const debtTotals = await this.db.getAllAsync<{ type: 'DEBT' | 'RECEIVABLE'; remaining: number }>(
      `SELECT d.type, COALESCE(SUM(d.principal_amount - COALESCE(p.paid, 0)), 0) AS remaining
       FROM debts d
       LEFT JOIN (SELECT debt_id, SUM(amount) AS paid FROM debt_payments GROUP BY debt_id) p ON p.debt_id = d.id
       GROUP BY d.type`,
    );
    const monthlyIncome = balances?.monthly_income ?? 0;
    const monthlyExpense = balances?.monthly_expense ?? 0;
    const availableBalance = balances?.available_balance ?? 0;
    const savingsAllocated = savings?.total ?? 0;
    const cashflowSeries = await this.db.getAllAsync<{ day: string; income: number; expense: number }>(
      `SELECT substr(t.date, 1, 10) AS day,
        COALESCE(SUM(CASE WHEN t.type = 'INCOME' THEN t.amount ELSE 0 END), 0) AS income,
        COALESCE(SUM(CASE WHEN t.type = 'EXPENSE' AND t.transaction_kind != 'SAVINGS_CONTRIBUTION' THEN t.amount ELSE 0 END), 0) AS expense
       FROM transactions t
       WHERE t.deleted_at IS NULL AND t.date >= ?
       GROUP BY substr(t.date, 1, 10)
       ORDER BY day ASC`,
      start,
    );
    return {
      availableBalance,
      totalBalance: availableBalance + savingsAllocated,
      monthlyIncome,
      monthlyExpense,
      netCashflow: monthlyIncome - monthlyExpense,
      activeDebt: debtTotals.find((item) => item.type === 'DEBT')?.remaining ?? 0,
      receivable: debtTotals.find((item) => item.type === 'RECEIVABLE')?.remaining ?? 0,
      savingsAllocated,
      cashflowSeries,
      recentTransactions: (await this.listTransactions()).slice(0, 5),
    };
  }

  async listDebts(type?: 'DEBT' | 'RECEIVABLE') {
    return this.db.getAllAsync<Debt>(
      `SELECT d.id, d.person_name, d.type, d.principal_amount, d.due_date, d.note,
        COALESCE(SUM(p.amount), 0) AS paid_amount,
        d.principal_amount - COALESCE(SUM(p.amount), 0) AS remaining_amount
       FROM debts d LEFT JOIN debt_payments p ON p.debt_id = d.id
       WHERE (? IS NULL OR d.type = ?)
       GROUP BY d.id ORDER BY CASE WHEN d.due_date IS NULL THEN 1 ELSE 0 END, d.due_date ASC`,
      type ?? null,
      type ?? null,
    );
  }

  async getDebt(debtId: string) {
    const debts = await this.listDebts();
    return debts.find((item) => item.id === debtId) ?? null;
  }

  async listDebtPayments(debtId: string) {
    return this.db.getAllAsync<DebtPayment>(
      `SELECT p.id, p.amount, p.payment_date, p.note, a.name AS account_name
       FROM debt_payments p JOIN accounts a ON a.id = p.account_id
       WHERE p.debt_id = ? ORDER BY p.payment_date DESC, p.created_at DESC`,
      debtId,
    );
  }

  async addDebt(input: { personName: string; type: 'DEBT' | 'RECEIVABLE'; amount: number; dueDate?: string; note?: string }) {
    assertPositive(input.amount);
    if (!input.personName.trim()) throw new Error('Nama orang wajib diisi.');
    const timestamp = now();
    await this.db.runAsync(
      `INSERT INTO debts (id, person_name, type, principal_amount, due_date, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id(),
      input.personName.trim(),
      input.type,
      input.amount,
      input.dueDate || null,
      input.note?.trim() || null,
      timestamp,
      timestamp,
    );
  }

  async payDebt(input: { debtId: string; accountId: string; amount: number; date: string; note?: string }) {
    assertPositive(input.amount);
    await this.db.withExclusiveTransactionAsync(async (transaction) => {
      const debt = await transaction.getFirstAsync<{ type: 'DEBT' | 'RECEIVABLE'; principal_amount: number }>(
        'SELECT type, principal_amount FROM debts WHERE id = ?',
        input.debtId,
      );
      if (!debt) throw new Error('Utang atau piutang tidak ditemukan.');
      const paid = await transaction.getFirstAsync<{ total: number }>(
        'SELECT COALESCE(SUM(amount), 0) AS total FROM debt_payments WHERE debt_id = ?',
        input.debtId,
      );
      const remaining = debt.principal_amount - (paid?.total ?? 0);
      if (input.amount > remaining) throw new Error('Pembayaran melebihi sisa nominal.');
      const transactionId = id();
      const timestamp = now();
      await transaction.runAsync(
        `INSERT INTO transactions
         (id, account_id, amount, type, transaction_kind, date, note, reference_type, reference_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        transactionId,
        input.accountId,
        input.amount,
        debt.type === 'DEBT' ? 'EXPENSE' : 'INCOME',
        debt.type === 'DEBT' ? 'DEBT_PAYMENT' : 'RECEIVABLE_PAYMENT',
        input.date,
        input.note?.trim() || null,
        debt.type,
        input.debtId,
        timestamp,
        timestamp,
      );
      await transaction.runAsync(
        `INSERT INTO debt_payments (id, debt_id, account_id, amount, payment_date, transaction_id, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        id(),
        input.debtId,
        input.accountId,
        input.amount,
        input.date,
        transactionId,
        input.note?.trim() || null,
        timestamp,
      );
    });
  }

  async listSavings() {
    return this.db.getAllAsync<SavingsGoal>(
      `SELECT g.id, g.name, g.target_amount, g.deadline, g.note,
        COALESCE(SUM(CASE WHEN c.type = 'DEPOSIT' THEN c.amount ELSE -c.amount END), 0) AS current_amount
       FROM savings_goals g LEFT JOIN savings_contributions c ON c.savings_goal_id = g.id
       WHERE g.status != 'CANCELLED' GROUP BY g.id ORDER BY g.created_at DESC`,
    );
  }

  async getSavings(goalId: string) {
    const goals = await this.listSavings();
    return goals.find((item) => item.id === goalId) ?? null;
  }

  async addSavingsGoal(input: { name: string; targetAmount: number; deadline?: string; note?: string }) {
    assertPositive(input.targetAmount);
    if (!input.name.trim()) throw new Error('Nama target wajib diisi.');
    const timestamp = now();
    await this.db.runAsync(
      `INSERT INTO savings_goals (id, name, target_amount, deadline, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      id(),
      input.name.trim(),
      input.targetAmount,
      input.deadline || null,
      input.note?.trim() || null,
      timestamp,
      timestamp,
    );
  }

  async contributeSavings(input: {
    goalId: string;
    accountId: string;
    amount: number;
    type: 'DEPOSIT' | 'WITHDRAWAL';
    date: string;
    note?: string;
  }) {
    assertPositive(input.amount);
    await this.db.withExclusiveTransactionAsync(async (transaction) => {
      const current = await transaction.getFirstAsync<{ total: number }>(
        `SELECT COALESCE(SUM(CASE WHEN type = 'DEPOSIT' THEN amount ELSE -amount END), 0) AS total
         FROM savings_contributions WHERE savings_goal_id = ?`,
        input.goalId,
      );
      if (input.type === 'WITHDRAWAL' && input.amount > (current?.total ?? 0)) {
        throw new Error('Penarikan melebihi dana tabungan.');
      }
      const transactionId = id();
      const timestamp = now();
      await transaction.runAsync(
        `INSERT INTO transactions
         (id, account_id, amount, type, transaction_kind, date, note, reference_type, reference_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'SAVINGS_GOAL', ?, ?, ?)`,
        transactionId,
        input.accountId,
        input.amount,
        input.type === 'DEPOSIT' ? 'EXPENSE' : 'INCOME',
        input.type === 'DEPOSIT' ? 'SAVINGS_CONTRIBUTION' : 'SAVINGS_WITHDRAWAL',
        input.date,
        input.note?.trim() || null,
        input.goalId,
        timestamp,
        timestamp,
      );
      await transaction.runAsync(
        `INSERT INTO savings_contributions
         (id, savings_goal_id, account_id, amount, type, transaction_id, date, note, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id(),
        input.goalId,
        input.accountId,
        input.amount,
        input.type,
        transactionId,
        input.date,
        input.note?.trim() || null,
        timestamp,
      );
      const goal = await transaction.getFirstAsync<{ target_amount: number }>('SELECT target_amount FROM savings_goals WHERE id = ?', input.goalId);
      const next = (current?.total ?? 0) + (input.type === 'DEPOSIT' ? input.amount : -input.amount);
      if (goal && next >= goal.target_amount) {
        await transaction.runAsync(`UPDATE savings_goals SET status = 'COMPLETED', updated_at = ? WHERE id = ?`, timestamp, input.goalId);
      } else {
        await transaction.runAsync(`UPDATE savings_goals SET status = 'ACTIVE', updated_at = ? WHERE id = ?`, timestamp, input.goalId);
      }
    });
  }

  async exportBackup(): Promise<BackupPayload> {
    const tables = ['accounts', 'categories', 'transactions', 'debts', 'debt_payments', 'savings_goals', 'savings_contributions', 'settings'] as const;
    const data: Record<string, Record<string, unknown>[]> = {};
    for (const table of tables) data[table] = await this.db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${table}`);
    const migration = await this.db.getFirstAsync<{ version: number }>('SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations');
    return { app: 'Arus', backupVersion: 1, schemaVersion: migration?.version ?? 0, createdAt: now(), currency: 'IDR', data };
  }

  async replaceFromBackup(payload: BackupPayload) {
    validateBackup(payload);
    const columns: Record<string, string[]> = {
      accounts: ['id', 'name', 'type', 'opening_balance', 'currency', 'is_archived', 'created_at', 'updated_at'],
      categories: ['id', 'name', 'type', 'icon', 'color', 'is_system', 'is_archived', 'created_at', 'updated_at'],
      transactions: ['id', 'account_id', 'category_id', 'amount', 'type', 'transaction_kind', 'date', 'note', 'reference_type', 'reference_id', 'created_at', 'updated_at', 'deleted_at'],
      debts: ['id', 'person_name', 'type', 'principal_amount', 'due_date', 'note', 'created_at', 'updated_at'],
      debt_payments: ['id', 'debt_id', 'account_id', 'amount', 'payment_date', 'transaction_id', 'note', 'created_at'],
      savings_goals: ['id', 'name', 'target_amount', 'deadline', 'note', 'status', 'created_at', 'updated_at'],
      savings_contributions: ['id', 'savings_goal_id', 'account_id', 'amount', 'type', 'transaction_id', 'date', 'note', 'created_at'],
      settings: ['key', 'value', 'updated_at'],
    };
    const insertOrder = ['accounts', 'categories', 'debts', 'savings_goals', 'transactions', 'debt_payments', 'savings_contributions', 'settings'];
    const deleteOrder = [...insertOrder].reverse();
    await this.db.withExclusiveTransactionAsync(async (transaction) => {
      for (const table of deleteOrder) await transaction.execAsync(`DELETE FROM ${table}`);
      for (const table of insertOrder) {
        const fields = columns[table];
        for (const row of payload.data[table] ?? []) {
          const values = fields.map((field) => row[field] ?? null);
          const placeholders = fields.map(() => '?').join(', ');
          await transaction.runAsync(
            `INSERT INTO ${table} (${fields.join(', ')}) VALUES (${placeholders})`,
            ...(values as Parameters<SQLiteDatabase['runAsync']> extends [string, ...infer P] ? P : never),
          );
        }
      }
      await transaction.runAsync(
        `INSERT INTO settings (key, value, updated_at) VALUES ('onboarding_complete', 'true', ?)
         ON CONFLICT(key) DO UPDATE SET value = 'true', updated_at = excluded.updated_at`,
        now(),
      );
    });
  }
}

export function validateBackup(payload: unknown): asserts payload is BackupPayload {
  if (!payload || typeof payload !== 'object') throw new Error('File backup tidak valid.');
  const candidate = payload as Partial<BackupPayload>;
  if (candidate.app !== 'Arus' || candidate.backupVersion !== 1 || !candidate.data || typeof candidate.schemaVersion !== 'number' || candidate.schemaVersion > 1) throw new Error('Format backup tidak didukung.');
  const required = ['accounts', 'categories', 'transactions', 'debts', 'debt_payments', 'savings_goals', 'savings_contributions', 'settings'];
  if (required.some((key) => !Array.isArray(candidate.data?.[key]))) throw new Error('Data backup tidak lengkap.');
  for (const transaction of candidate.data.transactions) {
    if (!Number.isSafeInteger(transaction.amount) || (transaction.amount as number) <= 0) throw new Error('Backup memuat nominal transaksi tidak valid.');
  }
  const ids = (table: string) => new Set(candidate.data?.[table].map((row) => row.id));
  const accountIds = ids('accounts');
  const categoryIds = ids('categories');
  const transactionIds = ids('transactions');
  const debtIds = ids('debts');
  const savingsIds = ids('savings_goals');
  const invalidTransaction = candidate.data.transactions.some((row) => !accountIds.has(row.account_id) || (row.category_id != null && !categoryIds.has(row.category_id)));
  const invalidDebtPayment = candidate.data.debt_payments.some((row) => !debtIds.has(row.debt_id) || !accountIds.has(row.account_id) || !transactionIds.has(row.transaction_id));
  const invalidSavings = candidate.data.savings_contributions.some((row) => !savingsIds.has(row.savings_goal_id) || !accountIds.has(row.account_id) || !transactionIds.has(row.transaction_id));
  if (invalidTransaction || invalidDebtPayment || invalidSavings) throw new Error('Backup memuat relasi data yang rusak.');
}
