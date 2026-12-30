import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { formatMoney, MAX_AMOUNT } from '@/utils/currency';
import { evaluateBudgetHealth } from '@/utils/budget-health';
import { normalizeRecipient } from '@/utils/recipient';
import { daysElapsed, daysInMonth, isoDaysAgo, localTodayIso, monthKey, monthRange, previousMonthKey, shiftMonthKey } from '@/utils/date';
import { LATEST_SCHEMA_VERSION } from './migrations';
import { withFinanceTransaction } from './transaction';
import type {
  Account,
  AccountType,
  BackupPayload,
  Category,
  CashflowPoint,
  CashflowRange,
  CategorySpend,
  DailySpendingPoint,
  DashboardSummary,
  Debt,
  DebtPayment,
  FinancialInsights,
  MonthlyInsights,
  SavingsGoal,
  TransactionFilter,
  TransactionItem,
  TransactionType,
  RecipientDetails,
  SelectedRecipient,
  TransferRecipient,
} from './types';

/** Kunci semu untuk uang keluar yang tidak punya kategori, yaitu pembayaran utang. */
const COMMITMENT_KEY = 'COMMITMENT';
const COMMITMENT_COLOR = '#B87824';
const DEFAULT_ACCOUNTS: { name: string; type: AccountType }[] = [
  { name: 'BCA', type: 'BANK' },
  { name: 'DANA', type: 'EWALLET' },
  { name: 'GoPay', type: 'EWALLET' },
  { name: 'ShopeePay', type: 'EWALLET' },
  { name: 'Livin Mandiri', type: 'BANK' },
  { name: 'Cash', type: 'CASH' },
];

/** Batas baris riwayat bila pemanggil tidak meminta jumlah tertentu. */
const DEFAULT_TRANSACTION_LIMIT = 500;
/** Baris "Transaksi terakhir" di Ringkasan. */
const RECENT_TRANSACTION_LIMIT = 5;

const now = () => new Date().toISOString();
const id = () => Crypto.randomUUID();

/**
 * `%` dan `_` adalah wildcard LIKE, bukan huruf biasa. Tanpa di-escape,
 * mengetik `_` di kotak cari mengembalikan seluruh riwayat alih-alih baris yang
 * benar-benar memuat karakter itu, dan catatan yang mengandung `%` tidak pernah
 * bisa ditemukan. Backslash sendiri ikut di-escape karena ia jadi karakter
 * ESCAPE-nya.
 */
function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

function assertPositive(amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('Nominal harus lebih dari Rp0.');
  if (!Number.isSafeInteger(amount) || amount > MAX_AMOUNT) {
    throw new Error(`Nominal terlalu besar. Maksimal ${formatMoney(MAX_AMOUNT)}.`);
  }
}

function assertTargetBalance(targetBalance: number) {
  if (!Number.isSafeInteger(targetBalance) || targetBalance < 0) throw new Error('Saldo rekening tidak valid.');
  if (targetBalance > MAX_AMOUNT) throw new Error(`Saldo rekening terlalu besar. Maksimal ${formatMoney(MAX_AMOUNT)}.`);
}

function assertAccountType(type: AccountType) {
  if (!['CASH', 'BANK', 'EWALLET', 'OTHER'].includes(type)) throw new Error('Jenis rekening tidak valid.');
}

function assertDate(value: string, label = 'Tanggal') {
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error(`${label} harus memakai format YYYY-MM-DD.`);
  }
}

async function assertAccount(db: SQLiteDatabase, accountId: string) {
  const account = await db.getFirstAsync<{ id: string }>('SELECT id FROM accounts WHERE id = ? AND is_archived = 0', accountId);
  if (!account) throw new Error('Rekening tidak ditemukan. Buka ulang halaman lalu coba lagi.');
}

async function getAccountLedger(db: SQLiteDatabase, accountId: string) {
  const account = await db.getFirstAsync<{ id: string; name: string; balance: number }>(
    `SELECT a.id, a.name, a.opening_balance + COALESCE(SUM(CASE
      WHEN t.type = 'INCOME' THEN t.amount
      WHEN t.type = 'EXPENSE' THEN -t.amount
      ELSE 0 END), 0) AS balance
     FROM accounts a
     LEFT JOIN transactions t ON t.account_id = a.id AND t.deleted_at IS NULL
     WHERE a.id = ? AND a.is_archived = 0
     GROUP BY a.id`,
    accountId,
  );
  if (!account) throw new Error('Rekening tidak ditemukan. Buka ulang halaman lalu coba lagi.');
  return account;
}

function insufficientBalanceMessage(account: { name: string; balance: number }, amount: number) {
  const shortfall = amount - account.balance;
  return `Saldo ${account.name} tidak mencukupi. Tersedia Rp ${account.balance.toLocaleString('id-ID')}, kurang Rp ${shortfall.toLocaleString('id-ID')}. Pilih rekening lain yang saldonya cukup.`;
}

export class FinanceRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  // Only the scoped repository shares this connection. Concurrent callers
  // on the original instance still go through the database queue.
  private transaction = (task: (db: SQLiteDatabase) => Promise<void>) =>
    withFinanceTransaction(this.db, task);

  async runAtomically(task: (repository: FinanceRepository) => Promise<void>) {
    await this.transaction(async (db) => {
      const scoped = new FinanceRepository(db);
      scoped.transaction = (nested) => nested(db);
      await task(scoped);
    });
  }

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
    const trimmed = accountName.trim();
    if (!trimmed) throw new Error('Nama rekening wajib diisi.');
    if (trimmed.length > 40) throw new Error('Nama rekening maksimal 40 karakter.');
    assertTargetBalance(openingBalance);
    const timestamp = now();
    await this.transaction(async (transaction) => {
      const existingAccount = await transaction.getFirstAsync<{ id: string }>('SELECT id FROM accounts WHERE is_archived = 0 LIMIT 1');
      if (!existingAccount) {
        await transaction.runAsync(
          `INSERT INTO accounts (id, name, type, opening_balance, currency, created_at, updated_at)
           VALUES (?, ?, 'CASH', ?, 'IDR', ?, ?)`,
          id(),
          trimmed,
          openingBalance,
          timestamp,
          timestamp,
        );
      }
      for (const account of DEFAULT_ACCOUNTS) {
        const duplicate = await transaction.getFirstAsync<{ id: string }>(
          `SELECT id FROM accounts
           WHERE lower(replace(name, ' ', '')) = lower(replace(?, ' ', '')) LIMIT 1`,
          account.name,
        );
        if (duplicate) continue;
        await transaction.runAsync(
          `INSERT INTO accounts (id, name, type, opening_balance, currency, created_at, updated_at)
           VALUES (?, ?, ?, 0, 'IDR', ?, ?)`,
          id(),
          account.name,
          account.type,
          timestamp,
          timestamp,
        );
      }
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
        const existingCategory = await transaction.getFirstAsync<{ id: string }>(
          'SELECT id FROM categories WHERE name = ? AND type = ? AND is_system = 1 LIMIT 1',
          name,
          type,
        );
        if (existingCategory) continue;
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
      await transaction.runAsync(
        `INSERT INTO settings (key, value, updated_at) VALUES ('default_multi_accounts_seeded', 'true', ?)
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
      ORDER BY CASE lower(a.name)
        WHEN 'bca' THEN 0
        WHEN 'dana' THEN 1
        WHEN 'gopay' THEN 2
        WHEN 'shopeepay' THEN 3
        WHEN 'shopee pay' THEN 3
        WHEN 'livin mandiri' THEN 4
        WHEN 'cash' THEN 5
        ELSE 6 END,
        a.created_at ASC
    `);
  }

  async getAccount(accountId: string) {
    const accounts = await this.listAccounts();
    return accounts.find((account) => account.id === accountId) ?? null;
  }

  async addAccount(input: { name: string; type: AccountType; openingBalance: number }) {
    const name = input.name.trim();
    if (!name) throw new Error('Nama rekening wajib diisi.');
    if (name.length > 40) throw new Error('Nama rekening maksimal 40 karakter.');
    assertAccountType(input.type);
    assertTargetBalance(input.openingBalance);
    const duplicate = await this.db.getFirstAsync<{ id: string }>(
      `SELECT id FROM accounts
       WHERE lower(replace(name, ' ', '')) = lower(replace(?, ' ', '')) AND is_archived = 0`,
      name,
    );
    if (duplicate) throw new Error('Rekening dengan nama itu sudah ada.');
    const timestamp = now();
    const accountId = id();
    await this.db.runAsync(
      `INSERT INTO accounts (id, name, type, opening_balance, currency, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'IDR', ?, ?)`,
      accountId,
      name,
      input.type,
      input.openingBalance,
      timestamp,
      timestamp,
    );
    return accountId;
  }

  /**
   * Isi `updateAccount`, dipisah supaya bisa ikut menumpang transaksi milik
   * pemanggil. `saveAccount` butuh rename dan penyesuaian saldo commit bersama.
   */
  private async applyAccountUpdate(db: SQLiteDatabase, accountId: string, input: { name: string; type: AccountType }) {
    const name = input.name.trim();
    if (!name) throw new Error('Nama rekening wajib diisi.');
    if (name.length > 40) throw new Error('Nama rekening maksimal 40 karakter.');
    assertAccountType(input.type);
    await assertAccount(db, accountId);
    const duplicate = await db.getFirstAsync<{ id: string }>(
      `SELECT id FROM accounts
       WHERE lower(replace(name, ' ', '')) = lower(replace(?, ' ', '')) AND id != ? AND is_archived = 0`,
      name,
      accountId,
    );
    if (duplicate) throw new Error('Rekening dengan nama itu sudah ada.');
    await db.runAsync(
      'UPDATE accounts SET name = ?, type = ?, updated_at = ? WHERE id = ?',
      name,
      input.type,
      now(),
      accountId,
    );
  }

  async updateAccount(accountId: string, input: { name: string; type: AccountType }) {
    await this.applyAccountUpdate(this.db, accountId, input);
  }

  /**
   * Menyimpan nama, jenis, dan saldo nyata rekening sebagai satu perubahan.
   *
   * Dulu layar memanggil `updateAccount` lalu `adjustAccountBalance` berurutan.
   * Keduanya commit sendiri-sendiri, jadi ketika langkah kedua gagal namanya
   * sudah terlanjur tersimpan sementara pengguna dibacakan "Perubahan belum
   * disimpan". `targetBalance` boleh `undefined` untuk menyunting identitas
   * rekening saja, tanpa menyentuh buku kas.
   */
  async saveAccount(accountId: string, input: { name: string; type: AccountType; targetBalance?: number; date: string; note?: string }) {
    if (input.targetBalance !== undefined) assertTargetBalance(input.targetBalance);
    assertDate(input.date);
    let applied = 0;
    await this.transaction(async (transaction) => {
      await this.applyAccountUpdate(transaction, accountId, input);
      if (input.targetBalance === undefined) return;
      applied = await this.applyBalanceAdjustment(transaction, { ...input, accountId, targetBalance: input.targetBalance });
    });
    return applied;
  }

  /**
   * Menghapus rekening dari daftar aktif tanpa memutus transaksi historis.
   * Relasi ke rekening memakai ON DELETE RESTRICT, sehingga arsip adalah bentuk
   * penghapusan yang aman untuk buku kas.
   */
  async archiveAccount(accountId: string) {
    const result = await this.db.runAsync(
      'UPDATE accounts SET is_archived = 1, updated_at = ? WHERE id = ? AND is_archived = 0',
      now(),
      accountId,
    );
    if (!result.changes) throw new Error('Rekening tidak ditemukan.');
  }

  /** Isi `adjustAccountBalance`, tanpa membuka transaksinya sendiri. */
  private async applyBalanceAdjustment(db: SQLiteDatabase, input: { accountId: string; targetBalance: number; date: string; note?: string }) {
    await assertAccount(db, input.accountId);
    const account = await db.getFirstAsync<{ name: string; balance: number }>(
      `SELECT a.name, a.opening_balance + COALESCE(SUM(CASE
        WHEN t.type = 'INCOME' THEN t.amount
        WHEN t.type = 'EXPENSE' THEN -t.amount
        ELSE 0 END), 0) AS balance
       FROM accounts a
       LEFT JOIN transactions t ON t.account_id = a.id AND t.deleted_at IS NULL
       WHERE a.id = ? GROUP BY a.id`,
      input.accountId,
    );
    if (!account) throw new Error('Rekening tidak ditemukan.');
    const difference = input.targetBalance - account.balance;
    if (difference === 0) return 0;
    const timestamp = now();
    await db.runAsync(
      `INSERT INTO transactions
       (id, account_id, amount, type, transaction_kind, date, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'BALANCE_ADJUSTMENT', ?, ?, ?, ?)`,
      id(),
      input.accountId,
      Math.abs(difference),
      difference > 0 ? 'INCOME' : 'EXPENSE',
      input.date,
      input.note?.trim() || `Penyesuaian saldo ${account.name}`,
      timestamp,
      timestamp,
    );
    return difference;
  }

  async adjustAccountBalance(input: { accountId: string; targetBalance: number; date: string; note?: string }) {
    assertTargetBalance(input.targetBalance);
    assertDate(input.date);
    // Selisih ditampung di luar callback: helper transaksi hanya
    // menerima callback yang mengembalikan void, jadi nilainya tidak bisa
    // dialirkan lewat return-nya.
    let applied = 0;
    await this.transaction(async (transaction) => {
      applied = await this.applyBalanceAdjustment(transaction, input);
    });
    return applied;
  }

  async listCategories(type: TransactionType) {
    return this.db.getAllAsync<Category>(
      `SELECT id, name, type, icon, color FROM categories
       WHERE type = ? AND is_archived = 0 ORDER BY is_system DESC, name ASC`,
      type,
    );
  }

  async listAllCategories() {
    return this.db.getAllAsync<Category & { is_system: number }>(
      `SELECT id, name, type, icon, color, is_system FROM categories
       WHERE is_archived = 0 ORDER BY type ASC, is_system DESC, name ASC`,
    );
  }

  async addCategory(input: { name: string; type: TransactionType; icon: string; color: string }) {
    const name = input.name.trim();
    const icon = input.icon.trim();
    const color = input.color.trim();
    if (!name) throw new Error('Nama kategori wajib diisi.');
    if (name.length > 30) throw new Error('Nama kategori maksimal 30 karakter.');
    if (input.type !== 'INCOME' && input.type !== 'EXPENSE') throw new Error('Jenis kategori tidak valid.');
    if (!icon || !color) throw new Error('Ikon dan warna kategori wajib dipilih.');
    const duplicate = await this.db.getFirstAsync<{ id: string }>(
      'SELECT id FROM categories WHERE lower(name) = lower(?) AND type = ? AND is_archived = 0',
      name,
      input.type,
    );
    if (duplicate) throw new Error('Kategori dengan nama itu sudah ada.');
    const timestamp = now();
    const categoryId = id();
    await this.db.runAsync(
      `INSERT INTO categories (id, name, type, icon, color, is_system, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
      categoryId,
      name,
      input.type,
      icon,
      color,
      timestamp,
      timestamp,
    );
    return categoryId;
  }

  /**
   * Kategori diarsipkan, bukan dihapus. `transactions.category_id` memakai
   * ON DELETE RESTRICT, jadi menghapus kategori yang pernah dipakai akan gagal
   * dan riwayat lama harus tetap utuh.
   */
  async archiveCategory(categoryId: string) {
    const result = await this.db.runAsync(
      'UPDATE categories SET is_archived = 1, updated_at = ? WHERE id = ? AND is_archived = 0',
      now(),
      categoryId,
    );
    if (!result.changes) throw new Error('Kategori tidak ditemukan.');
  }

  /**
   * Riwayat transaksi dengan penyaring opsional.
   *
   * `period` menerima tahun (`YYYY`) atau bulan (`YYYY-MM`); keduanya disaring
   * lewat prefiks tanggal sehingga indeks `idx_transactions_date` tetap dipakai.
   *
   * `limit` ada supaya pemanggil yang hanya butuh beberapa baris teratas —
   * Ringkasan mengambil lima — tidak ikut membayar subquery saldo berjalan
   * untuk 500 baris yang langsung dibuang.
   */
  async listTransactions(filter: TransactionFilter | string = {}) {
    const { search = '', period = null, type = 'ALL', limit: rawLimit = DEFAULT_TRANSACTION_LIMIT } =
      typeof filter === 'string' ? { search: filter } as TransactionFilter : filter;
    const limit = Number.isSafeInteger(rawLimit) && rawLimit > 0 ? rawLimit : DEFAULT_TRANSACTION_LIMIT;
    const keyword = search.trim();
    const term = `%${escapeLike(keyword)}%`;
    const periodPrefix = period ? `${escapeLike(period)}%` : null;

    return this.db.getAllAsync<TransactionItem>(
      `SELECT t.id, t.amount, t.type, t.transaction_kind, t.date, t.created_at, t.note,
        a.name AS account_name,
        a.opening_balance + COALESCE((
          SELECT SUM(CASE WHEN ledger.type = 'INCOME' THEN ledger.amount
            WHEN ledger.type = 'EXPENSE' THEN -ledger.amount ELSE 0 END)
          FROM transactions ledger
          WHERE ledger.account_id = t.account_id AND ledger.deleted_at IS NULL
            AND (ledger.date < t.date OR (ledger.date = t.date AND
              (ledger.created_at < t.created_at OR (ledger.created_at = t.created_at AND ledger.rowid <= t.rowid))))
        ), 0) AS account_balance_after,
        c.name AS category_name,
        d.source_name AS transfer_source_name, d.bank_name AS transfer_bank_name,
        d.account_number AS transfer_account_number, d.account_holder AS transfer_account_holder,
        d.amount AS transfer_amount, d.fee AS transfer_fee
       FROM transactions t
       JOIN accounts a ON a.id = t.account_id
       LEFT JOIN categories c ON c.id = t.category_id
       LEFT JOIN transfer_details d ON d.transaction_id = t.id
       WHERE t.deleted_at IS NULL
         AND (? = '' OR COALESCE(t.note, '') LIKE ? ESCAPE '\\' OR COALESCE(c.name, '') LIKE ? ESCAPE '\\'
           OR a.name LIKE ? ESCAPE '\\' OR d.source_name LIKE ? ESCAPE '\\' OR d.bank_name LIKE ? ESCAPE '\\'
           OR d.account_number LIKE ? ESCAPE '\\' OR d.account_holder LIKE ? ESCAPE '\\')
         AND (? IS NULL OR t.date LIKE ? ESCAPE '\\')
         AND (? = 'ALL' OR t.type = ? OR (? = 'TRANSFER' AND t.transaction_kind IN ('TRANSFER_IN', 'TRANSFER_OUT', 'EXTERNAL_TRANSFER')))
       ORDER BY t.date DESC, t.created_at DESC, t.rowid DESC LIMIT ?`,
      keyword,
      term,
      term,
      term,
      term,
      term,
      term,
      term,
      periodPrefix,
      periodPrefix,
      type,
      type,
      type,
      limit,
    );
  }

  /** Bulan yang benar-benar punya catatan, terbaru lebih dulu, untuk pemilih periode. */
  async listTransactionMonths() {
    const rows = await this.db.getAllAsync<{ month: string }>(
      `SELECT DISTINCT substr(date, 1, 7) AS month
       FROM transactions WHERE deleted_at IS NULL
       ORDER BY month DESC`,
    );
    return rows.map((row) => row.month);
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
    assertDate(input.date);
    await this.transaction(async (transaction) => {
      await assertAccount(transaction, input.accountId);
      const category = await transaction.getFirstAsync<{ type: TransactionType }>(
        'SELECT type FROM categories WHERE id = ? AND is_archived = 0',
        input.categoryId,
      );
      if (!category || category.type !== input.type) throw new Error('Kategori tidak cocok dengan jenis transaksi.');
      if (input.type === 'EXPENSE') {
        const account = await getAccountLedger(transaction, input.accountId);
        if (account.balance < input.amount) throw new Error(insufficientBalanceMessage(account, input.amount));
      }
      const timestamp = now();
      await transaction.runAsync(
        `INSERT INTO transactions
         (id, account_id, category_id, amount, type, transaction_kind, date, note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'NORMAL', ?, ?, ?, ?)`,
        id(), input.accountId, input.categoryId, input.amount, input.type, input.date,
        input.note?.trim() || null, timestamp, timestamp,
      );
    });
  }

  /** Transfer dicatat sebagai dua sisi ledger dalam satu transaksi database. */
  async transfer(input: { sourceAccountId: string; destinationAccountId: string; amount: number; date: string; note?: string }) {
    assertPositive(input.amount);
    assertDate(input.date);
    if (input.sourceAccountId === input.destinationAccountId) throw new Error('Rekening asal dan tujuan harus berbeda.');
    const transferId = id();
    await this.transaction(async (transaction) => {
      const source = await getAccountLedger(transaction, input.sourceAccountId);
      const destination = await getAccountLedger(transaction, input.destinationAccountId);
      if (source.balance < input.amount) throw new Error(insufficientBalanceMessage(source, input.amount));
      const timestamp = now();
      const note = input.note?.trim();
      await transaction.runAsync(
        `INSERT INTO transactions
         (id, account_id, amount, type, transaction_kind, date, note, reference_type, reference_id, created_at, updated_at)
         VALUES (?, ?, ?, 'EXPENSE', 'TRANSFER_OUT', ?, ?, 'TRANSFER', ?, ?, ?)`,
        id(), source.id, input.amount, input.date,
        note ? `Transfer ke ${destination.name} · ${note}` : `Transfer ke ${destination.name}`,
        transferId, timestamp, timestamp,
      );
      await transaction.runAsync(
        `INSERT INTO transactions
         (id, account_id, amount, type, transaction_kind, date, note, reference_type, reference_id, created_at, updated_at)
         VALUES (?, ?, ?, 'INCOME', 'TRANSFER_IN', ?, ?, 'TRANSFER', ?, ?, ?)`,
        id(), destination.id, input.amount, input.date,
        note ? `Transfer dari ${source.name} · ${note}` : `Transfer dari ${source.name}`,
        transferId, timestamp, timestamp,
      );
    });
    return transferId;
  }

  async listTransferRecipients() {
    return this.db.getAllAsync<TransferRecipient>(
      `SELECT id, bank_name, account_number, account_holder FROM transfer_recipients
       WHERE is_archived = 0 ORDER BY updated_at DESC, account_holder COLLATE NOCASE`,
    );
  }

  async saveTransferRecipient(input: RecipientDetails, recipientId?: string): Promise<TransferRecipient> {
    const details = normalizeRecipient(input);
    const targetId = recipientId?.trim() || undefined;
    let savedId = targetId ?? id();
    await this.transaction(async (transaction) => {
      const duplicate = await transaction.getFirstAsync<TransferRecipient & { is_archived: number }>(
        'SELECT * FROM transfer_recipients WHERE bank_name = ? AND account_number = ?',
        details.bank_name, details.account_number,
      );
      if (duplicate && duplicate.id !== targetId) {
        if (!targetId && (duplicate.is_archived === 1 || duplicate.account_holder === details.account_holder)) {
          savedId = duplicate.id;
        } else {
          throw new Error('Rekening ini sudah tersimpan. Edit penerima yang ada untuk mengubah namanya.');
        }
      }
      if (targetId) {
        const existing = await transaction.getFirstAsync('SELECT id FROM transfer_recipients WHERE id = ? AND is_archived = 0', targetId);
        if (!existing) throw new Error('Penerima tidak ditemukan. Pilih ulang penerima.');
      }
      const timestamp = now();
      await transaction.runAsync(
        `INSERT INTO transfer_recipients (id, bank_name, account_number, account_holder, is_archived, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, ?, ?)
         ON CONFLICT(id) DO UPDATE SET bank_name = excluded.bank_name, account_number = excluded.account_number,
           account_holder = excluded.account_holder, is_archived = 0, updated_at = excluded.updated_at`,
        savedId, details.bank_name, details.account_number, details.account_holder, timestamp, timestamp,
      );
    });
    return { id: savedId, ...details };
  }

  async archiveTransferRecipient(recipientId: string) {
    const result = await this.db.runAsync('UPDATE transfer_recipients SET is_archived = 1, updated_at = ? WHERE id = ? AND is_archived = 0', now(), recipientId);
    if (!result.changes) throw new Error('Penerima tidak ditemukan.');
  }

  async recordExternalTransfer(input: {
    sourceAccountId: string; recipient: SelectedRecipient; categoryId: string;
    amount: number; fee?: number; date: string; note?: string;
  }) {
    assertPositive(input.amount);
    assertDate(input.date);
    const fee = input.fee ?? 0;
    if (!Number.isSafeInteger(fee) || fee < 0) throw new Error('Biaya admin harus berupa rupiah utuh, minimal Rp0.');
    const total = input.amount + fee;
    assertPositive(total);
    const details = normalizeRecipient(input.recipient);
    const transactionId = id();
    await this.transaction(async (transaction) => {
      const source = await getAccountLedger(transaction, input.sourceAccountId);
      if (source.balance < total) throw new Error(insufficientBalanceMessage(source, total));
      const category = await transaction.getFirstAsync<{ type: string }>('SELECT type FROM categories WHERE id = ? AND is_archived = 0', input.categoryId);
      if (category?.type !== 'EXPENSE') throw new Error('Pilih kategori pengeluaran untuk transfer ini.');
      const recipientId = input.recipient.id?.trim() || null;
      if (recipientId) {
        const saved = await transaction.getFirstAsync<TransferRecipient>('SELECT * FROM transfer_recipients WHERE id = ? AND is_archived = 0', recipientId);
        if (!saved || saved.bank_name !== details.bank_name || saved.account_number !== details.account_number || saved.account_holder !== details.account_holder) {
          throw new Error('Data penerima berubah. Pilih ulang penerima sebelum mencatat transfer.');
        }
      }
      const timestamp = now();
      await transaction.runAsync(
        `INSERT INTO transactions (id, account_id, category_id, amount, type, transaction_kind, date, note, reference_type, reference_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'EXPENSE', 'EXTERNAL_TRANSFER', ?, ?, 'EXTERNAL_TRANSFER', ?, ?, ?)`,
        transactionId, source.id, input.categoryId, total, input.date, input.note?.trim() || null, transactionId, timestamp, timestamp,
      );
      // Snapshot recipient and source labels so later edits cannot rewrite history.
      await transaction.runAsync(
        `INSERT INTO transfer_details (transaction_id, recipient_id, source_name, bank_name, account_number, account_holder, amount, fee)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        transactionId, recipientId, source.name, details.bank_name, details.account_number, details.account_holder, input.amount, fee,
      );
    });
    return transactionId;
  }

  async getBudgetHealth(asOf = localTodayIso()) {
    assertDate(asOf);
    const row = await this.db.getFirstAsync<{ available_balance: number; first_record: string | null; recent_expense: number }>(
      `SELECT
        COALESCE((SELECT SUM(a.opening_balance + COALESCE((
          SELECT SUM(CASE WHEN t.type = 'INCOME' THEN t.amount WHEN t.type = 'EXPENSE' THEN -t.amount ELSE 0 END)
          FROM transactions t WHERE t.account_id = a.id AND t.deleted_at IS NULL AND t.date <= ?
        ), 0)) FROM accounts a WHERE a.is_archived = 0), 0) AS available_balance,
        MIN(CASE WHEN transaction_kind IN ('NORMAL', 'DEBT_PAYMENT', 'RECEIVABLE_PAYMENT', 'EXTERNAL_TRANSFER') THEN date END) AS first_record,
        COALESCE(SUM(CASE WHEN type = 'EXPENSE' AND transaction_kind IN ('NORMAL', 'DEBT_PAYMENT', 'EXTERNAL_TRANSFER')
          AND date >= ? THEN amount ELSE 0 END), 0) AS recent_expense
       FROM transactions WHERE deleted_at IS NULL AND date < ?`,
      asOf, isoDaysAgo(30, asOf), asOf,
    );
    return evaluateBudgetHealth({ asOf, availableBalance: row?.available_balance ?? 0,
      firstRecordDate: row?.first_record ?? null, recentExpense: row?.recent_expense ?? 0 });
  }

  async getDashboard(): Promise<DashboardSummary> {
    const { start, end } = monthRange();
    const balances = await this.db.getFirstAsync<{
      available_balance: number;
      monthly_income: number;
      monthly_expense: number;
    }>(
      `SELECT
        COALESCE((
          SELECT SUM(a.opening_balance + COALESCE((
            SELECT SUM(CASE WHEN account_transaction.type = 'INCOME' THEN account_transaction.amount
              WHEN account_transaction.type = 'EXPENSE' THEN -account_transaction.amount ELSE 0 END)
            FROM transactions account_transaction
            WHERE account_transaction.account_id = a.id AND account_transaction.deleted_at IS NULL
          ), 0))
          FROM accounts a WHERE a.is_archived = 0
        ), 0) AS available_balance,
        COALESCE(SUM(CASE WHEN t.type = 'INCOME' AND t.transaction_kind NOT IN ('SAVINGS_WITHDRAWAL', 'BALANCE_ADJUSTMENT', 'TRANSFER_IN') AND t.date >= ? AND t.date < ? THEN t.amount ELSE 0 END), 0) AS monthly_income,
        COALESCE(SUM(CASE WHEN t.type = 'EXPENSE' AND t.transaction_kind NOT IN ('SAVINGS_CONTRIBUTION', 'BALANCE_ADJUSTMENT', 'TRANSFER_OUT') AND t.date >= ? AND t.date < ? THEN t.amount ELSE 0 END), 0)
          AS monthly_expense
       FROM transactions t WHERE t.deleted_at IS NULL`,
      start, end,
      start, end,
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
    // Deret arus kas sengaja tidak dihitung di sini. Grafik Ringkasan memanggil
    // `getCashflowSeries(range)` sendiri karena rentangnya bisa diganti, jadi
    // agregat harian di sini hanya pekerjaan yang hasilnya dibuang.
    return {
      availableBalance,
      totalBalance: availableBalance + savingsAllocated,
      monthlyIncome,
      monthlyExpense,
      netCashflow: monthlyIncome - monthlyExpense,
      activeDebt: debtTotals.find((item) => item.type === 'DEBT')?.remaining ?? 0,
      receivable: debtTotals.find((item) => item.type === 'RECEIVABLE')?.remaining ?? 0,
      savingsAllocated,
      recentTransactions: await this.listTransactions({ limit: RECENT_TRANSACTION_LIMIT }),
    };
  }

  /**
   * Bahan analisa "boros atau tidak". Alokasi tabungan tidak dihitung sebagai
   * pengeluaran karena uangnya masih milik pengguna, sementara pembayaran utang
   * dihitung sebagai uang keluar tapi ditandai bukan belanja pilihan agar orang
   * yang sedang disiplin melunasi utang tidak divonis boros.
   */
  /**
   * Menghitung seluruh bahan analisa untuk satu bulan. Dipakai dua kali — bulan
   * berjalan dan bulan lalu — supaya kedua skor kesehatan lahir dari formula
   * yang identik dan selisihnya bermakna.
   *
   * `debtCutoff` merekonstruksi beban utang pada tanggal tersebut. Memakai
   * snapshot utang hari ini untuk bulan lalu akan membuat selisih skor salah
   * setiap kali ada utang baru.
   */
  private async buildMonthlyInsights(month: string, debtCutoff: string | null): Promise<MonthlyInsights> {
    const previous = previousMonthKey(month);
    const current = monthRange(month);
    const before = monthRange(previous);
    const EXPENSE_FILTER = `t.deleted_at IS NULL AND t.type = 'EXPENSE' AND t.transaction_kind NOT IN ('SAVINGS_CONTRIBUTION', 'BALANCE_ADJUSTMENT', 'TRANSFER_OUT')`;

    const totals = await this.db.getFirstAsync<{ income: number; expense: number; previous_expense: number }>(
      `SELECT
        COALESCE(SUM(CASE WHEN t.type = 'INCOME' AND t.transaction_kind NOT IN ('SAVINGS_WITHDRAWAL', 'BALANCE_ADJUSTMENT', 'TRANSFER_IN')
          AND t.date >= ? AND t.date < ? THEN t.amount ELSE 0 END), 0) AS income,
        COALESCE(SUM(CASE WHEN t.type = 'EXPENSE' AND t.transaction_kind NOT IN ('SAVINGS_CONTRIBUTION', 'BALANCE_ADJUSTMENT', 'TRANSFER_OUT')
          AND t.date >= ? AND t.date < ? THEN t.amount ELSE 0 END), 0) AS expense,
        COALESCE(SUM(CASE WHEN t.type = 'EXPENSE' AND t.transaction_kind NOT IN ('SAVINGS_CONTRIBUTION', 'BALANCE_ADJUSTMENT', 'TRANSFER_OUT')
          AND t.date >= ? AND t.date < ? THEN t.amount ELSE 0 END), 0) AS previous_expense
       FROM transactions t WHERE t.deleted_at IS NULL`,
      current.start, current.end,
      current.start, current.end,
      before.start, before.end,
    );

    const categories = await this.db.getAllAsync<Omit<CategorySpend, 'discretionary'> & { discretionary: number }>(
      `SELECT
        COALESCE(t.category_id, ?) AS "key",
        COALESCE(c.name, 'Bayar utang') AS name,
        COALESCE(c.icon, 'handshake-outline') AS icon,
        COALESCE(c.color, ?) AS color,
        COALESCE(SUM(CASE WHEN t.date >= ? AND t.date < ? THEN t.amount ELSE 0 END), 0) AS amount,
        COALESCE(SUM(CASE WHEN t.date >= ? AND t.date < ? THEN t.amount ELSE 0 END), 0) AS previousAmount,
        CASE WHEN t.category_id IS NULL THEN 0 ELSE 1 END AS discretionary
       FROM transactions t
       LEFT JOIN categories c ON c.id = t.category_id
       WHERE ${EXPENSE_FILTER} AND t.date >= ? AND t.date < ?
       GROUP BY "key"
       HAVING amount > 0 OR previousAmount > 0
       ORDER BY amount DESC, previousAmount DESC`,
      COMMITMENT_KEY,
      COMMITMENT_COLOR,
      current.start, current.end,
      before.start, before.end,
      before.start, current.end,
    );

    const largest = await this.db.getFirstAsync<{ name: string; amount: number; date: string }>(
      `SELECT COALESCE(c.name, 'Bayar utang') AS name, t.amount, t.date
       FROM transactions t LEFT JOIN categories c ON c.id = t.category_id
       WHERE ${EXPENSE_FILTER} AND t.date >= ? AND t.date < ?
       ORDER BY t.amount DESC, t.created_at DESC LIMIT 1`,
      current.start,
      current.end,
    );

    const createdCutoffIso = debtCutoff ? new Date(`${debtCutoff}T00:00:00`).toISOString() : null;
    const debt = debtCutoff && createdCutoffIso
      ? await this.db.getFirstAsync<{ remaining: number }>(
        `SELECT COALESCE((SELECT SUM(d.principal_amount) FROM debts d WHERE d.type = 'DEBT' AND d.created_at < ?), 0)
              - COALESCE((SELECT SUM(p.amount) FROM debt_payments p JOIN debts d ON d.id = p.debt_id
                          WHERE d.type = 'DEBT' AND d.created_at < ? AND p.payment_date < ?), 0) AS remaining`,
        createdCutoffIso,
        createdCutoffIso,
        debtCutoff,
      )
      : await this.db.getFirstAsync<{ remaining: number }>(
        `SELECT COALESCE(SUM(d.principal_amount - COALESCE(p.paid, 0)), 0) AS remaining
         FROM debts d
         LEFT JOIN (SELECT debt_id, SUM(amount) AS paid FROM debt_payments GROUP BY debt_id) p ON p.debt_id = d.id
         WHERE d.type = 'DEBT'`,
      );

    return {
      month,
      income: totals?.income ?? 0,
      expense: totals?.expense ?? 0,
      previousExpense: totals?.previous_expense ?? 0,
      categories: categories.map((row) => ({ ...row, discretionary: row.discretionary === 1 })),
      largestTransaction: largest ?? null,
      debtBurden: Math.max(0, debt?.remaining ?? 0),
      daysElapsed: daysElapsed(month),
      daysInMonth: daysInMonth(month),
    };
  }

  async getInsights(): Promise<FinancialInsights> {
    const month = monthKey();
    const previousMonth = previousMonthKey(month);
    const [current, previous] = await Promise.all([
      this.buildMonthlyInsights(month, null),
      this.buildMonthlyInsights(previousMonth, monthRange(month).start),
    ]);
    // Bulan lalu hanya dianggap ada bila benar-benar tercatat sesuatu.
    const recorded = previous.income > 0 || previous.expense > 0;
    return { ...current, previous: recorded ? previous : null };
  }

  /**
   * Deret arus kas untuk rentang yang dipilih. Bucket harian untuk 1 bulan,
   * bulanan untuk sisanya. Filter transaction_kind-nya sama persis dengan
   * getDashboard agar alokasi tabungan dan penyesuaian saldo tetap dikecualikan.
   */
  async getCashflowSeries(range: CashflowRange): Promise<CashflowPoint[]> {
    const daily = range === '1B';
    const months = range === '3B' ? 3 : range === '6B' ? 6 : 12;
    const today = localTodayIso();
    const month = today.slice(0, 7);
    const start = daily ? isoDaysAgo(29, today) : `${shiftMonthKey(month, -(months - 1))}-01`;
    const bucket = daily ? 'substr(t.date, 1, 10)' : 'substr(t.date, 1, 7)';

    const rows = await this.db.getAllAsync<CashflowPoint>(
      `SELECT ${bucket} AS bucket,
        COALESCE(SUM(CASE WHEN t.type = 'INCOME' AND t.transaction_kind NOT IN ('SAVINGS_WITHDRAWAL', 'BALANCE_ADJUSTMENT', 'TRANSFER_IN') THEN t.amount ELSE 0 END), 0) AS income,
        COALESCE(SUM(CASE WHEN t.type = 'EXPENSE' AND t.transaction_kind NOT IN ('SAVINGS_CONTRIBUTION', 'BALANCE_ADJUSTMENT', 'TRANSFER_OUT') THEN t.amount ELSE 0 END), 0) AS expense
       FROM transactions t
       WHERE t.deleted_at IS NULL AND t.date >= ? AND t.date < ?
       GROUP BY bucket
       ORDER BY bucket ASC`,
      start, daily ? isoDaysAgo(-1, today) : monthRange(month).end,
    );

    // Bucket kosong diisi nol. Tanpa ini, bulan tanpa transaksi hilang dari
    // deret dan garis grafik melompat seolah waktunya rapat.
    const filled = new Map(rows.map((row) => [row.bucket, row]));
    const series: CashflowPoint[] = [];
    if (daily) {
      for (let offset = 29; offset >= 0; offset -= 1) {
        const key = isoDaysAgo(offset, today);
        series.push(filled.get(key) ?? { bucket: key, income: 0, expense: 0 });
      }
    } else {
      for (let offset = months - 1; offset >= 0; offset -= 1) {
        const key = shiftMonthKey(month, -offset);
        series.push(filled.get(key) ?? { bucket: key, income: 0, expense: 0 });
      }
    }
    return series;
  }

  /** Matriks pengeluaran harian zero-filled (Sen–Min × Minggu) untuk Heatmap Analisis. */
  async getDailySpendingHeatmap(month = monthKey()): Promise<DailySpendingPoint[]> {
    if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('Bulan harus memakai format YYYY-MM.');
    const range = monthRange(month);
    const rows = await this.db.getAllAsync<{ day: string; amount: number; count: number }>(
      `SELECT substr(t.date, 1, 10) AS day,
        COALESCE(SUM(t.amount), 0) AS amount,
        COUNT(*) AS count
       FROM transactions t
       WHERE t.deleted_at IS NULL
         AND t.type = 'EXPENSE'
         AND t.transaction_kind NOT IN ('SAVINGS_CONTRIBUTION', 'BALANCE_ADJUSTMENT', 'TRANSFER_OUT')
         AND t.date >= ? AND t.date < ?
       GROUP BY day
       ORDER BY day ASC`,
      range.start,
      range.end,
    );

    const byDay = new Map(rows.map((row) => [row.day, row]));
    const [year, mon] = month.split('-').map(Number);
    const totalDays = daysInMonth(month);
    const firstWeekday = (new Date(Date.UTC(year, mon - 1, 1)).getUTCDay() + 6) % 7;

    const cells: DailySpendingPoint[] = [];
    for (let day = 1; day <= totalDays; day += 1) {
      const iso = `${month}-${String(day).padStart(2, '0')}`;
      const slot = firstWeekday + day - 1;
      const hit = byDay.get(iso);
      cells.push({
        date: iso,
        dayOfMonth: day,
        weekday: slot % 7,
        weekIndex: Math.floor(slot / 7),
        amount: hit?.amount ?? 0,
        count: hit?.count ?? 0,
      });
    }
    return cells;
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
      `SELECT p.id, p.amount, p.payment_date, p.created_at, p.note, a.name AS account_name
       FROM debt_payments p JOIN accounts a ON a.id = p.account_id
       WHERE p.debt_id = ? ORDER BY p.payment_date DESC, p.created_at DESC`,
      debtId,
    );
  }

  async addDebt(input: { personName: string; type: 'DEBT' | 'RECEIVABLE'; amount: number; dueDate?: string; note?: string }) {
    assertPositive(input.amount);
    if (!input.personName.trim()) throw new Error('Nama orang wajib diisi.');
    if (input.dueDate) assertDate(input.dueDate, 'Jatuh tempo');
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
    assertDate(input.date);
    await this.transaction(async (transaction) => {
      await assertAccount(transaction, input.accountId);
      const debt = await transaction.getFirstAsync<{ type: 'DEBT' | 'RECEIVABLE'; principal_amount: number; person_name: string }>(
        'SELECT type, principal_amount, person_name FROM debts WHERE id = ?',
        input.debtId,
      );
      if (!debt) throw new Error('Utang atau piutang tidak ditemukan.');
      const paid = await transaction.getFirstAsync<{ total: number }>(
        'SELECT COALESCE(SUM(amount), 0) AS total FROM debt_payments WHERE debt_id = ?',
        input.debtId,
      );
      const remaining = debt.principal_amount - (paid?.total ?? 0);
      if (input.amount > remaining) throw new Error('Pembayaran melebihi sisa nominal.');
      const account = await getAccountLedger(transaction, input.accountId);
      if (debt.type === 'DEBT' && account.balance < input.amount) {
        throw new Error(insufficientBalanceMessage(account, input.amount));
      }
      const transactionId = id();
      const timestamp = now();
      const paymentNote = input.note?.trim()
        || (debt.type === 'DEBT' ? `Pembayaran utang kepada ${debt.person_name}` : `Penerimaan piutang dari ${debt.person_name}`);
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
        paymentNote,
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
        paymentNote,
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

  async getSavingsLastDepositMap(): Promise<Record<string, string>> {
    const rows = await this.db.getAllAsync<{ savings_goal_id: string; last_date: string }>(
      `SELECT savings_goal_id, MAX(date) AS last_date
       FROM savings_contributions
       WHERE type = 'DEPOSIT'
       GROUP BY savings_goal_id`,
    );
    const map: Record<string, string> = {};
    for (const row of rows) {
      if (row.last_date) map[row.savings_goal_id] = row.last_date;
    }
    return map;
  }

  async getSavings(goalId: string) {
    const goals = await this.listSavings();
    return goals.find((item) => item.id === goalId) ?? null;
  }

  async addSavingsGoal(input: { name: string; targetAmount: number; deadline?: string; note?: string }) {
    assertPositive(input.targetAmount);
    if (!input.name.trim()) throw new Error('Nama target wajib diisi.');
    if (input.deadline) assertDate(input.deadline, 'Tenggat');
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
    assertDate(input.date);
    await this.transaction(async (transaction) => {
      await assertAccount(transaction, input.accountId);
      const goal = await transaction.getFirstAsync<{ target_amount: number; status: string }>(
        'SELECT target_amount, status FROM savings_goals WHERE id = ?',
        input.goalId,
      );
      if (!goal || goal.status === 'CANCELLED') throw new Error('Target tabungan tidak ditemukan.');
      const current = await transaction.getFirstAsync<{ total: number }>(
        `SELECT COALESCE(SUM(CASE WHEN type = 'DEPOSIT' THEN amount ELSE -amount END), 0) AS total
         FROM savings_contributions WHERE savings_goal_id = ?`,
        input.goalId,
      );
      if (input.type === 'WITHDRAWAL' && input.amount > (current?.total ?? 0)) {
        throw new Error('Penarikan melebihi dana tabungan.');
      }
      if (input.type === 'DEPOSIT') {
        const account = await getAccountLedger(transaction, input.accountId);
        if (account.balance < input.amount) throw new Error(insufficientBalanceMessage(account, input.amount));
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
      const next = (current?.total ?? 0) + (input.type === 'DEPOSIT' ? input.amount : -input.amount);
      if (next >= goal.target_amount) {
        await transaction.runAsync(`UPDATE savings_goals SET status = 'COMPLETED', updated_at = ? WHERE id = ?`, timestamp, input.goalId);
      } else {
        await transaction.runAsync(`UPDATE savings_goals SET status = 'ACTIVE', updated_at = ? WHERE id = ?`, timestamp, input.goalId);
      }
    });
  }

  async exportBackup(): Promise<BackupPayload> {
    const tables = ['accounts', 'categories', 'transactions', 'debts', 'debt_payments', 'savings_goals', 'savings_contributions', 'settings', 'transfer_recipients', 'transfer_details'] as const;
    const data: Record<string, Record<string, unknown>[]> = {};
    let schemaVersion = 0;
    await this.transaction(async (db) => {
      for (const table of tables) data[table] = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${table}`);
      const migration = await db.getFirstAsync<{ version: number }>('SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations');
      schemaVersion = migration?.version ?? 0;
    });
    return { app: 'Arus', backupVersion: 1, schemaVersion, createdAt: now(), currency: 'IDR', data };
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
      transfer_recipients: ['id', 'bank_name', 'account_number', 'account_holder', 'is_archived', 'created_at', 'updated_at'],
      transfer_details: ['transaction_id', 'recipient_id', 'source_name', 'bank_name', 'account_number', 'account_holder', 'amount', 'fee'],
    };
    const insertOrder = ['accounts', 'categories', 'debts', 'savings_goals', 'transactions', 'debt_payments', 'savings_contributions', 'settings', 'transfer_recipients', 'transfer_details'];
    const deleteOrder = [...insertOrder].reverse();
    await this.transaction(async (transaction) => {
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
      const timestamp = now();
      await transaction.runAsync(
        `INSERT INTO settings (key, value, updated_at) VALUES ('onboarding_complete', 'true', ?)
         ON CONFLICT(key) DO UPDATE SET value = 'true', updated_at = excluded.updated_at`,
        timestamp,
      );
      await transaction.runAsync(
        `INSERT INTO settings (key, value, updated_at) VALUES ('default_multi_accounts_seeded', 'true', ?)
         ON CONFLICT(key) DO UPDATE SET value = 'true', updated_at = excluded.updated_at`,
        timestamp,
      );
    });
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function validateBackup(payload: unknown): asserts payload is BackupPayload {
  if (!isPlainRecord(payload)) throw new Error('File backup tidak valid.');
  const candidate = payload as Partial<BackupPayload>;
  if (
    candidate.app !== 'Arus'
    || candidate.currency !== 'IDR'
    || candidate.backupVersion !== 1
    || !isPlainRecord(candidate.data)
    || !Number.isSafeInteger(candidate.schemaVersion)
    || (candidate.schemaVersion as number) < 1
    || (candidate.schemaVersion as number) > LATEST_SCHEMA_VERSION
  ) {
    throw new Error('Format backup tidak didukung.');
  }
  const required = ['accounts', 'categories', 'transactions', 'debts', 'debt_payments', 'savings_goals', 'savings_contributions', 'settings'];
  if (required.some((key) => !Array.isArray(candidate.data?.[key]))) throw new Error('Data backup tidak lengkap.');
  for (const table of ['transfer_recipients', 'transfer_details']) {
    if ((candidate.schemaVersion! >= 3 || candidate.data[table] !== undefined) && !Array.isArray(candidate.data[table])) {
      throw new Error('Data backup transfer tidak lengkap.');
    }
  }
  for (const table of [...required, 'transfer_recipients', 'transfer_details']) {
    const rows = candidate.data[table];
    if (rows && rows.some((row) => !isPlainRecord(row))) {
      throw new Error(`Backup memuat baris tidak valid pada ${table}.`);
    }
  }

  // Validasi nominal dan jenis sebelum memeriksa relasi/ID agar error nominal tetap presisi.
  for (const transaction of candidate.data.transactions) {
    if (!Number.isSafeInteger(transaction.amount) || (transaction.amount as number) <= 0 || (transaction.amount as number) > MAX_AMOUNT) {
      throw new Error('Backup memuat nominal transaksi tidak valid.');
    }
    if (transaction.type !== 'INCOME' && transaction.type !== 'EXPENSE') {
      throw new Error('Backup memuat jenis transaksi tidak valid.');
    }
  }
  if (candidate.data.debts.some((row) => !Number.isSafeInteger(row.principal_amount) || (row.principal_amount as number) <= 0 || (row.principal_amount as number) > MAX_AMOUNT || !['DEBT', 'RECEIVABLE'].includes(String(row.type)))) {
    throw new Error('Backup memuat data utang tidak valid.');
  }
  if (candidate.data.debt_payments.some((row) => !Number.isSafeInteger(row.amount) || (row.amount as number) <= 0 || (row.amount as number) > MAX_AMOUNT)) {
    throw new Error('Backup memuat pembayaran utang tidak valid.');
  }
  if (candidate.data.savings_goals.some((row) => !Number.isSafeInteger(row.target_amount) || (row.target_amount as number) <= 0 || (row.target_amount as number) > MAX_AMOUNT || !['ACTIVE', 'COMPLETED', 'CANCELLED'].includes(String(row.status)))) {
    throw new Error('Backup memuat target tabungan tidak valid.');
  }
  if (candidate.data.savings_contributions.some((row) => !Number.isSafeInteger(row.amount) || (row.amount as number) <= 0 || (row.amount as number) > MAX_AMOUNT || !['DEPOSIT', 'WITHDRAWAL'].includes(String(row.type)))) {
    throw new Error('Backup memuat kontribusi tabungan tidak valid.');
  }

  const collectUniqueIds = (table: string) => {
    const set = new Set<string>();
    for (const row of candidate.data?.[table] ?? []) {
      if (typeof row.id !== 'string' || !row.id.trim() || set.has(row.id)) {
        throw new Error(`Backup memuat ID tidak valid atau duplikat pada ${table}.`);
      }
      set.add(row.id);
    }
    return set;
  };

  for (const account of candidate.data.accounts) {
    if (typeof account.name !== 'string' || !account.name.trim()
      || account.currency !== 'IDR' || ![0, 1].includes(account.is_archived as number)
      || !['CASH', 'BANK', 'EWALLET', 'OTHER'].includes(String(account.type))
      || !Number.isSafeInteger(account.opening_balance) || (account.opening_balance as number) < 0 || (account.opening_balance as number) > MAX_AMOUNT) {
      throw new Error('Backup memuat data rekening tidak valid.');
    }
  }
  for (const category of candidate.data.categories) {
    if (typeof category.name !== 'string' || !category.name.trim()
      || ![0, 1].includes(category.is_archived as number) || ![0, 1].includes(category.is_system as number)
      || !['INCOME', 'EXPENSE'].includes(String(category.type))
      || typeof category.icon !== 'string' || typeof category.color !== 'string') {
      throw new Error('Backup memuat data kategori tidak valid.');
    }
  }
  const settingKeys = new Set<string>();
  for (const setting of candidate.data.settings) {
    if (typeof setting.key !== 'string' || !setting.key || settingKeys.has(setting.key) || typeof setting.value !== 'string') {
      throw new Error('Backup memuat pengaturan tidak valid.');
    }
    settingKeys.add(setting.key);
  }

  const accountIds = collectUniqueIds('accounts');
  collectUniqueIds('categories');
  collectUniqueIds('transactions');
  collectUniqueIds('debts');
  const savingsIds = collectUniqueIds('savings_goals');
  collectUniqueIds('debt_payments');
  collectUniqueIds('savings_contributions');

  const recipients = candidate.data.transfer_recipients ?? [];
  const details = candidate.data.transfer_details ?? [];
  const recipientIds = new Set<unknown>();
  const recipientAccounts = new Set<string>();
  const validateRecipientRow = (row: Record<string, unknown>) => {
    if (!row || typeof row.bank_name !== 'string' || typeof row.account_number !== 'string' || typeof row.account_holder !== 'string') {
      throw new Error('Backup memuat penerima transfer tidak valid.');
    }
    const normalized = normalizeRecipient(row as RecipientDetails);
    if (normalized.bank_name !== row.bank_name || normalized.account_number !== row.account_number || normalized.account_holder !== row.account_holder) {
      throw new Error('Backup memuat format penerima tidak valid.');
    }
  };
  for (const row of recipients) {
    validateRecipientRow(row);
    const key = JSON.stringify([row.bank_name, row.account_number]);
    if (typeof row.id !== 'string' || !row.id || recipientIds.has(row.id) || recipientAccounts.has(key)
      || ![0, 1].includes(row.is_archived as number) || typeof row.created_at !== 'string' || typeof row.updated_at !== 'string') {
      throw new Error('Backup memuat penerima duplikat atau tidak valid.');
    }
    recipientIds.add(row.id);
    recipientAccounts.add(key);
  }
  const transferIds = new Set<unknown>();
  const ledgerById = new Map(candidate.data.transactions.map((row) => [row.id, row]));
  const categories = new Map(candidate.data.categories.map((row) => [row.id, row.type]));
  for (const row of details) {
    validateRecipientRow(row);
    const ledger = ledgerById.get(row.transaction_id);
    if (!ledger || ledger.type !== 'EXPENSE' || ledger.transaction_kind !== 'EXTERNAL_TRANSFER'
      || categories.get(ledger.category_id) !== 'EXPENSE'
      || ledger.reference_type !== 'EXTERNAL_TRANSFER' || ledger.reference_id !== row.transaction_id
      || typeof row.source_name !== 'string' || !row.source_name.trim() || transferIds.has(row.transaction_id)
      || (row.recipient_id != null && !recipientIds.has(row.recipient_id))
      || !Number.isSafeInteger(row.amount) || (row.amount as number) <= 0
      || !Number.isSafeInteger(row.fee) || (row.fee as number) < 0
      || (row.amount as number) + (row.fee as number) !== ledger.amount || (ledger.amount as number) > MAX_AMOUNT) {
      throw new Error('Backup memuat detail transfer atau relasi yang rusak.');
    }
    transferIds.add(row.transaction_id);
  }
  if (candidate.data.transactions.some((row) => row.transaction_kind === 'EXTERNAL_TRANSFER' && !transferIds.has(row.id))) {
    throw new Error('Backup kehilangan detail transfer.');
  }

  const debts = new Map(candidate.data.debts.map((row) => [row.id, row]));
  const linked = new Set<unknown>();
  const paid = new Map<unknown, number>();
  for (const debt of debts.values()) {
    if (typeof debt.person_name !== 'string' || !debt.person_name.trim()) throw new Error('Nama utang tidak valid.');
    if (debt.due_date != null) assertDate(debt.due_date as string);
  }
  for (const goal of candidate.data.savings_goals) {
    if (typeof goal.name !== 'string' || !goal.name.trim()) throw new Error('Nama target tidak valid.');
    if (goal.deadline != null) assertDate(goal.deadline as string);
  }
  for (const row of candidate.data.debt_payments) {
    const debt = debts.get(row.debt_id);
    const entry = ledgerById.get(row.transaction_id);
    const total = (paid.get(row.debt_id) ?? 0) + Number(row.amount);
    if (!debt || !entry || linked.has(entry.id) || entry.deleted_at != null
      || entry.transaction_kind !== (debt.type === 'DEBT' ? 'DEBT_PAYMENT' : 'RECEIVABLE_PAYMENT')
      || entry.reference_id !== debt.id || entry.account_id !== row.account_id
      || entry.amount !== row.amount || entry.date !== row.payment_date || total > Number(debt.principal_amount)) {
      throw new Error('Backup memuat pembayaran yang tidak cocok dengan transaksi utang.');
    }
    paid.set(row.debt_id, total);
    linked.add(entry.id);
  }
  for (const row of candidate.data.savings_contributions) {
    const entry = ledgerById.get(row.transaction_id);
    if (typeof row.savings_goal_id !== 'string' || !savingsIds.has(row.savings_goal_id)
      || !entry || linked.has(entry.id) || entry.deleted_at != null
      || entry.transaction_kind !== (row.type === 'DEPOSIT' ? 'SAVINGS_CONTRIBUTION' : 'SAVINGS_WITHDRAWAL')
      || entry.reference_id !== row.savings_goal_id || entry.account_id !== row.account_id
      || entry.amount !== row.amount || entry.date !== row.date) {
      throw new Error('Backup memuat kontribusi yang tidak cocok dengan transaksi tabungan.');
    }
    linked.add(entry.id);
  }

  const transfers = new Map<string, Record<string, unknown>[]>();
  for (const row of candidate.data.transactions) {
    assertDate(row.date as string);
    if (typeof row.account_id !== 'string' || !accountIds.has(row.account_id)
      || (row.category_id != null && categories.get(row.category_id) !== row.type)) {
      throw new Error('Backup memuat relasi rekening atau kategori yang rusak.');
    }
    switch (row.transaction_kind) {
      case 'NORMAL':
        if (!row.category_id) throw new Error('Kategori transaksi tidak tersedia.');
        break;
      case 'BALANCE_ADJUSTMENT':
      case 'EXTERNAL_TRANSFER':
        break;
      case 'TRANSFER_IN':
      case 'TRANSFER_OUT': {
        if (row.reference_type !== 'TRANSFER' || typeof row.reference_id !== 'string' || !row.reference_id
          || row.type !== (row.transaction_kind === 'TRANSFER_IN' ? 'INCOME' : 'EXPENSE')) {
          throw new Error('Referensi transfer tidak valid.');
        }
        const entries = transfers.get(row.reference_id) ?? [];
        entries.push(row);
        transfers.set(row.reference_id, entries);
        break;
      }
      case 'DEBT_PAYMENT':
      case 'RECEIVABLE_PAYMENT':
      case 'SAVINGS_CONTRIBUTION':
      case 'SAVINGS_WITHDRAWAL': {
        const expense = row.transaction_kind === 'DEBT_PAYMENT' || row.transaction_kind === 'SAVINGS_CONTRIBUTION';
        if (!linked.has(row.id) || row.type !== (expense ? 'EXPENSE' : 'INCOME')) {
          throw new Error('Rincian utang atau tabungan tidak cocok dengan transaksi.');
        }
        break;
      }
      default:
        throw new Error('Jenis catatan transaksi tidak dikenal.');
    }
  }
  for (const entries of transfers.values()) {
    const [a, b] = entries;
    if (entries.length !== 2 || a.type === b.type || a.account_id === b.account_id
      || a.amount !== b.amount || a.date !== b.date || (a.deleted_at == null) !== (b.deleted_at == null)) {
      throw new Error('Kedua sisi transfer dalam backup tidak cocok.');
    }
  }
}
