import type { SQLiteDatabase } from 'expo-sqlite';

import { withFinanceTransaction } from './transaction';

const migrations = [
  {
    version: 1,
    name: 'initial_ledger',
    sql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY NOT NULL,
        migration_name TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('CASH','BANK','EWALLET','OTHER')),
        opening_balance INTEGER NOT NULL DEFAULT 0 CHECK(opening_balance >= 0),
        currency TEXT NOT NULL DEFAULT 'IDR',
        is_archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS categories (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('INCOME','EXPENSE')),
        icon TEXT NOT NULL,
        color TEXT NOT NULL,
        is_system INTEGER NOT NULL DEFAULT 0,
        is_archived INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY NOT NULL,
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
        category_id TEXT REFERENCES categories(id) ON DELETE RESTRICT,
        amount INTEGER NOT NULL CHECK(amount > 0),
        type TEXT NOT NULL CHECK(type IN ('INCOME','EXPENSE','TRANSFER')),
        transaction_kind TEXT NOT NULL,
        date TEXT NOT NULL,
        note TEXT,
        reference_type TEXT,
        reference_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS debts (
        id TEXT PRIMARY KEY NOT NULL,
        person_name TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('DEBT','RECEIVABLE')),
        principal_amount INTEGER NOT NULL CHECK(principal_amount > 0),
        due_date TEXT,
        note TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS debt_payments (
        id TEXT PRIMARY KEY NOT NULL,
        debt_id TEXT NOT NULL REFERENCES debts(id) ON DELETE RESTRICT,
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
        amount INTEGER NOT NULL CHECK(amount > 0),
        payment_date TEXT NOT NULL,
        transaction_id TEXT NOT NULL UNIQUE REFERENCES transactions(id) ON DELETE RESTRICT,
        note TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS savings_goals (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        target_amount INTEGER NOT NULL CHECK(target_amount > 0),
        deadline TEXT,
        note TEXT,
        status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE','COMPLETED','CANCELLED')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS savings_contributions (
        id TEXT PRIMARY KEY NOT NULL,
        savings_goal_id TEXT NOT NULL REFERENCES savings_goals(id) ON DELETE RESTRICT,
        account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE RESTRICT,
        amount INTEGER NOT NULL CHECK(amount > 0),
        type TEXT NOT NULL CHECK(type IN ('DEPOSIT','WITHDRAWAL')),
        transaction_id TEXT NOT NULL UNIQUE REFERENCES transactions(id) ON DELETE RESTRICT,
        date TEXT NOT NULL,
        note TEXT,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);
      CREATE INDEX IF NOT EXISTS idx_transactions_account_date ON transactions(account_id, date);
      CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_type ON transactions(type);
      CREATE INDEX IF NOT EXISTS idx_debts_type_due ON debts(type, due_date);
      CREATE INDEX IF NOT EXISTS idx_debt_payments_debt ON debt_payments(debt_id);
      CREATE INDEX IF NOT EXISTS idx_savings_contributions_goal ON savings_contributions(savings_goal_id);
    `,
  },
  {
    version: 2,
    name: 'default_multi_accounts',
    sql: `
      UPDATE accounts
      SET name = 'Cash', updated_at = datetime('now')
      WHERE lower(name) = 'kas utama'
        AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'default_multi_accounts_seeded' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM accounts WHERE lower(name) = 'cash');

      INSERT INTO accounts (id, name, type, opening_balance, currency, is_archived, created_at, updated_at)
      SELECT 'account-default-bca', 'BCA', 'BANK', 0, 'IDR', 0, datetime('now'), datetime('now')
      WHERE EXISTS (SELECT 1 FROM settings WHERE key = 'onboarding_complete' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'default_multi_accounts_seeded' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM accounts WHERE lower(name) = 'bca');

      INSERT INTO accounts (id, name, type, opening_balance, currency, is_archived, created_at, updated_at)
      SELECT 'account-default-dana', 'DANA', 'EWALLET', 0, 'IDR', 0, datetime('now'), datetime('now')
      WHERE EXISTS (SELECT 1 FROM settings WHERE key = 'onboarding_complete' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'default_multi_accounts_seeded' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM accounts WHERE lower(name) = 'dana');

      INSERT INTO accounts (id, name, type, opening_balance, currency, is_archived, created_at, updated_at)
      SELECT 'account-default-gopay', 'GoPay', 'EWALLET', 0, 'IDR', 0, datetime('now'), datetime('now')
      WHERE EXISTS (SELECT 1 FROM settings WHERE key = 'onboarding_complete' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'default_multi_accounts_seeded' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM accounts WHERE lower(replace(name, ' ', '')) = 'gopay');

      INSERT INTO accounts (id, name, type, opening_balance, currency, is_archived, created_at, updated_at)
      SELECT 'account-default-shopeepay', 'ShopeePay', 'EWALLET', 0, 'IDR', 0, datetime('now'), datetime('now')
      WHERE EXISTS (SELECT 1 FROM settings WHERE key = 'onboarding_complete' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'default_multi_accounts_seeded' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM accounts WHERE lower(replace(name, ' ', '')) IN ('shopeepay', 'shopepay'));

      INSERT INTO accounts (id, name, type, opening_balance, currency, is_archived, created_at, updated_at)
      SELECT 'account-default-livin', 'Livin Mandiri', 'BANK', 0, 'IDR', 0, datetime('now'), datetime('now')
      WHERE EXISTS (SELECT 1 FROM settings WHERE key = 'onboarding_complete' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'default_multi_accounts_seeded' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM accounts WHERE lower(replace(name, ' ', '')) IN ('livinmandiri', 'livin'));

      INSERT INTO accounts (id, name, type, opening_balance, currency, is_archived, created_at, updated_at)
      SELECT 'account-default-cash', 'Cash', 'CASH', 0, 'IDR', 0, datetime('now'), datetime('now')
      WHERE EXISTS (SELECT 1 FROM settings WHERE key = 'onboarding_complete' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'default_multi_accounts_seeded' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM accounts WHERE lower(name) = 'cash');

      INSERT INTO settings (key, value, updated_at)
      SELECT 'default_multi_accounts_seeded', 'true', datetime('now')
      WHERE EXISTS (SELECT 1 FROM settings WHERE key = 'onboarding_complete' AND value = 'true')
        AND NOT EXISTS (SELECT 1 FROM settings WHERE key = 'default_multi_accounts_seeded');
    `,
  },
  {
    version: 3,
    name: 'external_transfers_and_recipients',
    sql: `
      CREATE TABLE IF NOT EXISTS transfer_recipients (
        id TEXT PRIMARY KEY NOT NULL,
        bank_name TEXT NOT NULL,
        account_number TEXT NOT NULL,
        account_holder TEXT NOT NULL,
        is_archived INTEGER NOT NULL DEFAULT 0 CHECK(is_archived IN (0,1)),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(bank_name, account_number)
      );
      CREATE TABLE IF NOT EXISTS transfer_details (
        transaction_id TEXT PRIMARY KEY NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
        recipient_id TEXT REFERENCES transfer_recipients(id) ON DELETE RESTRICT,
        source_name TEXT NOT NULL,
        bank_name TEXT NOT NULL,
        account_number TEXT NOT NULL,
        account_holder TEXT NOT NULL,
        amount INTEGER NOT NULL CHECK(amount > 0),
        fee INTEGER NOT NULL DEFAULT 0 CHECK(fee >= 0)
      );
    `,
  },
] as const;

/**
 * Versi skema tertinggi yang dikenali build ini. Diturunkan dari daftar migrasi
 * supaya validasi backup ikut naik sendiri saat migrasi baru ditambahkan —
 * sebelumnya angkanya ditulis tangan dan sempat tertinggal, membuat backup yang
 * baru diekspor ditolak saat hendak dipulihkan.
 */
export const LATEST_SCHEMA_VERSION = migrations[migrations.length - 1].version;

export async function migrateDatabase(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY NOT NULL,
    migration_name TEXT NOT NULL,
    applied_at TEXT NOT NULL
  );`);
  // Migration SQL is intentionally idempotent. Re-running it repairs databases
  // left half-created by an interrupted first launch without deleting user data.
  for (const migration of migrations) {
    await withFinanceTransaction(db, async (transaction) => {
      await transaction.execAsync(migration.sql);
      await transaction.runAsync(
        `INSERT INTO schema_migrations (version, migration_name, applied_at) VALUES (?, ?, ?)
         ON CONFLICT(version) DO NOTHING`,
        migration.version,
        migration.name,
        new Date().toISOString(),
      );
    });
  }

  const integrity = await db.getFirstAsync<{ quick_check: string }>('PRAGMA quick_check;');
  if (integrity?.quick_check !== 'ok') {
    throw new Error(`Database lokal rusak: ${integrity?.quick_check ?? 'hasil pemeriksaan tidak tersedia'}`);
  }
}
