import { DatabaseSync } from 'node:sqlite';

import { runAgentActions } from '@/ai/agent-action-runner';
import { migrateDatabase } from './migrations';
import { FinanceRepository, validateBackup } from './repository';
import dummyBackup from '../../arus-dummy-data.json';
import { evaluateHealth } from '@/utils/insights';
import { isoDaysAgo, todayIso } from '@/utils/date';

jest.mock('expo-crypto', () => {
  let value = 0;
  return { randomUUID: () => `test-id-${++value}` };
});

class TestDatabase {
  constructor() {
    this.native = new DatabaseSync(':memory:');
  }

  async execAsync(source) {
    this.native.exec(source);
  }

  async runAsync(source, ...params) {
    const result = this.native.prepare(source).run(...params);
    return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
  }

  async getFirstAsync(source, ...params) {
    return this.native.prepare(source).get(...params) ?? null;
  }

  async getAllAsync(source, ...params) {
    return this.native.prepare(source).all(...params);
  }

  async withExclusiveTransactionAsync(task) {
    this.native.exec('BEGIN IMMEDIATE');
    try {
      await task(this);
      this.native.exec('COMMIT');
    } catch (error) {
      this.native.exec('ROLLBACK');
      throw error;
    }
  }

  close() {
    this.native.close();
  }
}

describe('penerima dan transfer eksternal', () => {
  let db;
  let repository;
  let source;
  let category;
  const date = todayIso();
  const recipient = { bank_name: 'BRI', account_number: '001234567890', account_holder: 'Budi Santoso' };
  const input = (overrides = {}) => ({ sourceAccountId: source.id, categoryId: category.id, recipient, amount: 100_000, fee: 2_500, date, ...overrides });
  beforeEach(async () => {
    db = new TestDatabase();
    await migrateDatabase(db);
    repository = new FinanceRepository(db);
    await repository.completeOnboarding('BCA', 1_000_000);
    source = (await repository.listAccounts()).find((row) => row.name === 'BCA');
    [category] = await repository.listCategories('EXPENSE');
  });
  afterEach(() => db.close());

  it('membatalkan seluruh aksi AI bila saldo habis dan aman dicoba ulang', async () => {
    const expense = { type: 'create_transaction', transactionType: 'EXPENSE', accountId: source.id, categoryId: category.id, date, amount: 600_000 };
    await expect(runAgentActions(repository, [expense, expense])).rejects.toThrow('tidak mencukupi');
    expect(await repository.listTransactions()).toHaveLength(0);
    expect((await repository.getAccount(source.id)).balance).toBe(1_000_000);
    await expect(runAgentActions(repository, [expense, { ...expense, amount: 100_000 }])).resolves.toBe(2);
    expect((await repository.getAccount(source.id)).balance).toBe(300_000);
  });

  it('menolak backup dengan catatan yang tidak cocok tanpa mengubah saldo saat ini', async () => {
    for (const mutate of [
      (data) => { data.transactions[0].date = '2026-02-31'; },
      (data) => { data.transactions[0].transaction_kind = 'UNKNOWN'; },
      (data) => { data.debt_payments[0].amount += 1; },
      (data) => { data.savings_contributions[0].amount += 1; },
      (data) => { data.transactions.find((t) => t.transaction_kind === 'TRANSFER_IN').amount += 1; },
      (data) => { data.transactions = data.transactions.filter((t) => t.transaction_kind !== 'TRANSFER_OUT'); },
    ]) {
      const copy = JSON.parse(JSON.stringify(dummyBackup));
      mutate(copy.data);
      await expect(repository.replaceFromBackup(copy)).rejects.toThrow();
      expect((await repository.getAccount(source.id)).balance).toBe(1_000_000);
    }
  });

  it('mencatat satu debit termasuk biaya, tanpa menambah saldo rekening penerima', async () => {
    const before = await repository.getDashboard();
    await repository.recordExternalTransfer(input());
    const rows = await repository.listTransactions();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ amount: 102_500, transaction_kind: 'EXTERNAL_TRANSFER', transfer_source_name: 'BCA', transfer_bank_name: 'BRI',
      transfer_account_number: '001234567890', transfer_account_holder: 'Budi Santoso', transfer_amount: 100_000, transfer_fee: 2_500, account_balance_after: 897_500 });
    expect(await repository.listTransferRecipients()).toHaveLength(0);
    expect(await repository.getDashboard()).toMatchObject({ availableBalance: before.availableBalance - 102_500, monthlyExpense: 102_500, monthlyIncome: 0 });
    const insights = await repository.getInsights();
    expect(insights.expense).toBe(102_500);
    expect(insights.categories.find((row) => row.key === category.id).amount).toBe(102_500);
    expect((await repository.getCashflowSeries('1B')).find((row) => row.bucket === date).expense).toBe(102_500);
    expect(await repository.getBudgetHealth(isoDaysAgo(-1, date))).toMatchObject({ averageDailyExpense: 102_500 });
  });

  it('menyimpan, memakai ulang, mengedit dan mengarsipkan penerima tanpa menulis ulang riwayat', async () => {
    const saved = await repository.saveTransferRecipient({ ...recipient, bank_name: ' bri ', account_number: '0012 3456-7890' });
    await repository.recordExternalTransfer(input({ recipient: saved }));
    await repository.recordExternalTransfer(input({ recipient: saved, amount: 50_000, fee: 0 }));
    expect(await repository.listTransferRecipients()).toEqual([saved]);
    const edited = await repository.saveTransferRecipient({ ...recipient, account_holder: 'Budi Baru', bank_name: 'BNI', account_number: '000999999' }, saved.id);
    await repository.updateAccount(source.id, { name: 'Rekening Gaji', type: 'BANK' });
    expect(await repository.listTransactions()).toEqual(expect.arrayContaining([expect.objectContaining({ transfer_account_holder: 'Budi Santoso', transfer_bank_name: 'BRI', transfer_source_name: 'BCA' })]));
    await expect(repository.recordExternalTransfer(input({ recipient: saved }))).rejects.toThrow('Data penerima berubah');
    await repository.archiveTransferRecipient(edited.id);
    expect(await repository.listTransferRecipients()).toHaveLength(0);
    expect(await repository.listTransactions()).toHaveLength(2);
    await expect(repository.recordExternalTransfer(input({ recipient: edited }))).rejects.toThrow('Data penerima berubah');
  });

  it('mencegah duplikasi rekening dan mempertahankan angka nol di depan', async () => {
    const saved = await repository.saveTransferRecipient(recipient);
    expect(await repository.saveTransferRecipient({ ...recipient, bank_name: 'bri' })).toEqual(saved);
    await expect(repository.saveTransferRecipient({ ...recipient, account_holder: 'Nama berbeda' })).rejects.toThrow('sudah tersimpan');
    await repository.archiveTransferRecipient(saved.id);
    expect((await repository.saveTransferRecipient(recipient)).id).toBe(saved.id);
    expect((await repository.listTransferRecipients())[0].account_number).toBe('001234567890');
  });

  it('menolak saldo kurang termasuk biaya, kategori salah, dan input tidak valid', async () => {
    await expect(repository.recordExternalTransfer(input({ amount: 1_000_000 }))).rejects.toThrow('tidak mencukupi');
    for (const fee of [-1, 0.5, Number.NaN, Number.MAX_SAFE_INTEGER]) {
      await expect(repository.recordExternalTransfer(input({ fee }))).rejects.toThrow();
    }
    await expect(repository.recordExternalTransfer(input({ amount: 0 }))).rejects.toThrow();
    await expect(repository.recordExternalTransfer(input({ date: '2026-02-31' }))).rejects.toThrow('Tanggal');
    const [income] = await repository.listCategories('INCOME');
    await expect(repository.recordExternalTransfer(input({ categoryId: income.id }))).rejects.toThrow('kategori pengeluaran');
    await expect(repository.recordExternalTransfer(input({ recipient: { ...recipient, account_number: '123abc' } }))).rejects.toThrow('Nomor rekening');
    expect(await repository.listTransactions()).toHaveLength(0);
    expect((await repository.getDashboard()).availableBalance).toBe(1_000_000);
  });

  it('rollback debit jika penyimpanan snapshot gagal', async () => {
    await db.execAsync("CREATE TRIGGER fail_transfer BEFORE INSERT ON transfer_details BEGIN SELECT RAISE(ABORT, 'test failure'); END;");
    await expect(repository.recordExternalTransfer(input())).rejects.toThrow('test failure');
    expect(await repository.listTransactions()).toHaveLength(0);
    expect((await repository.getDashboard()).availableBalance).toBe(1_000_000);
  });

  it('mencari nama, bank dan nomor rekening serta menggabungkan filter transfer', async () => {
    await repository.recordExternalTransfer(input());
    const destination = (await repository.listAccounts()).find((row) => row.name === 'Cash');
    await repository.transfer({ sourceAccountId: source.id, destinationAccountId: destination.id, amount: 20_000, date });
    await repository.addTransaction({ accountId: source.id, categoryId: category.id, amount: 10_000, type: 'EXPENSE', date });
    for (const search of ['Budi', 'BRI', '001234567890']) {
      expect(await repository.listTransactions({ type: 'TRANSFER', search, period: date.slice(0, 7) })).toHaveLength(1);
    }
    expect(await repository.listTransactions({ type: 'TRANSFER' })).toHaveLength(3);
    expect(await repository.listTransactions({ type: 'TRANSFER', period: '2000' })).toHaveLength(0);
  });

  it('memigrasikan ulang tanpa kehilangan penerima dan memulihkan snapshot terarsip', async () => {
    const saved = await repository.saveTransferRecipient(recipient);
    await repository.recordExternalTransfer(input({ recipient: saved }));
    await repository.archiveTransferRecipient(saved.id);
    await migrateDatabase(db);
    const backup = await repository.exportBackup();
    expect(backup.schemaVersion).toBe(3);
    expect(backup.data.transfer_details).toHaveLength(1);
    await repository.replaceFromBackup(backup);
    expect((await repository.listTransactions())[0].transfer_account_number).toBe(recipient.account_number);
    expect(await repository.listTransferRecipients()).toHaveLength(0);
    expect((await repository.getDashboard()).availableBalance).toBe(897_500);
  });

  it('menerima backup v2 tanpa tabel baru dan menolak backup transfer rusak sebelum mengubah data', async () => {
    const legacy = await repository.exportBackup();
    legacy.schemaVersion = 2;
    delete legacy.data.transfer_recipients;
    delete legacy.data.transfer_details;
    const saved = await repository.saveTransferRecipient(recipient);
    await repository.recordExternalTransfer(input({ recipient: saved }));
    const current = await repository.exportBackup();
    const corrupt = (change) => { const copy = JSON.parse(JSON.stringify(current)); change(copy); return copy; };
    const invalids = [
      corrupt((copy) => { copy.data.transfer_details[0].fee = 0; }),
      corrupt((copy) => { copy.data.transfer_details[0].recipient_id = 'missing'; }),
      corrupt((copy) => { copy.data.transfer_details = []; }),
      corrupt((copy) => { copy.data.transfer_recipients[0].account_number = 1234; }),
      corrupt((copy) => { delete copy.data.transfer_recipients; }),
      corrupt((copy) => { copy.data.transfer_details.push(copy.data.transfer_details[0]); }),
    ];
    for (const invalid of invalids) {
      await expect(repository.replaceFromBackup(invalid)).rejects.toThrow();
      expect(await repository.listTransactions()).toHaveLength(1);
    }
    await repository.replaceFromBackup(legacy);
    expect(await repository.listTransferRecipients()).toHaveLength(0);
    expect(await repository.listTransactions()).toHaveLength(0);
    expect((await repository.getDashboard()).availableBalance).toBe(1_000_000);
  });
});

function previousMonth() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1)).toISOString().slice(0, 7);
}

describe('flow finansial utama', () => {
  let database;
  let repository;
  const date = todayIso();

  beforeEach(async () => {
    database = new TestDatabase();
    await migrateDatabase(database);
    repository = new FinanceRepository(database);
  });

  afterEach(() => database.close());

  it('menghitung daya tahan saldo dari ledger tanpa transfer, tabungan, atau transaksi mendatang dalam rata-rata', async () => {
    await repository.completeOnboarding('Cash', 2_000_000);
    const accounts = await repository.listAccounts();
    const cash = accounts.find((item) => item.name === 'Cash');
    const bca = accounts.find((item) => item.name === 'BCA');
    const [expense] = await repository.listCategories('EXPENSE');
    const [income] = await repository.listCategories('INCOME');
    const add = (amount, type, date, note) => repository.addTransaction({ accountId: cash.id, categoryId: type === 'EXPENSE' ? expense.id : income.id, amount, type, date, note });
    await add(100_000, 'EXPENSE', '2026-07-29'); // Outside the 30-day window, still affects balance.
    await add(100_000, 'EXPENSE', '2026-07-30'); // Inclusive lower boundary.
    await add(150_000, 'EXPENSE', '2026-08-28');
    await add(20_000, 'EXPENSE', '2026-08-29'); // Today affects balance, not the completed-day average.
    await add(900_000, 'INCOME', '2026-08-30');
    await add(10_000, 'EXPENSE', '2026-08-30');
    await add(25_000, 'EXPENSE', '2026-08-01', 'deleted');
    await database.runAsync("UPDATE transactions SET deleted_at = '2026-08-02' WHERE note = 'deleted'");
    await repository.transfer({ sourceAccountId: cash.id, destinationAccountId: bca.id, amount: 200_000, date: '2026-08-20' });
    await repository.addSavingsGoal({ name: 'Darurat', targetAmount: 500_000 });
    const [goal] = await repository.listSavings();
    await repository.contributeSavings({ goalId: goal.id, accountId: cash.id, amount: 200_000, type: 'DEPOSIT', date: '2026-08-20' });
    await repository.contributeSavings({ goalId: goal.id, accountId: cash.id, amount: 50_000, type: 'WITHDRAWAL', date: '2026-08-21' });
    await repository.addDebt({ personName: 'Budi', type: 'DEBT', amount: 100_000 });
    const [debt] = await repository.listDebts('DEBT');
    await repository.payDebt({ debtId: debt.id, accountId: cash.id, amount: 50_000, date: '2026-08-25' });
    expect(await repository.getBudgetHealth('2026-08-29')).toMatchObject({
      availableBalance: 1_430_000, historyDays: 30, averageDailyExpense: 10_000, runwayDays: 143,
    });
    await repository.archiveAccount(bca.id);
    expect((await repository.getBudgetHealth('2026-08-29')).availableBalance).toBe(1_230_000);
  });

  it('tidak mengarang riwayat dari penyesuaian saldo, mendukung riwayat pendek dan validasi tanggal', async () => {
    await repository.completeOnboarding('Cash', 100_000);
    const cash = (await repository.listAccounts()).find((item) => item.name === 'Cash');
    await repository.adjustAccountBalance({ accountId: cash.id, targetBalance: 200_000, date: '2026-07-01' });
    expect(await repository.getBudgetHealth('2026-08-29')).toMatchObject({ availableBalance: 200_000, historyDays: 0, status: 'insufficient' });
    const [expense] = await repository.listCategories('EXPENSE');
    await repository.addTransaction({ accountId: cash.id, categoryId: expense.id, amount: 70_000, type: 'EXPENSE', date: '2026-08-22' });
    expect(await repository.getBudgetHealth('2026-08-29')).toMatchObject({ historyDays: 7, averageDailyExpense: 10_000, runwayDays: 13 });
    await expect(repository.getBudgetHealth('2026-02-31')).rejects.toThrow('Tanggal');
  });

  it('menjalankan onboarding berulang tanpa menduplikasi rekening dan kategori', async () => {
    await repository.completeOnboarding('Dompet utama', 1_000_000);
    const afterFirstRun = await repository.listAccounts();

    await repository.completeOnboarding('Dompet duplikat', 2_000_000);
    const afterSecondRun = await repository.listAccounts();

    // Onboarding menyemai rekening bawaan, jadi yang diuji adalah sifat
    // idempotennya: menjalankannya dua kali tidak boleh menambah apa pun.
    expect(afterSecondRun).toHaveLength(afterFirstRun.length);
    expect(new Set(afterSecondRun.map((account) => account.name.toLowerCase())).size).toBe(afterSecondRun.length);
    expect(afterSecondRun.filter((account) => account.name === 'Dompet utama')).toHaveLength(1);
    expect(afterSecondRun.some((account) => account.name === 'Dompet duplikat')).toBe(false);

    expect(await repository.listCategories('INCOME')).toHaveLength(3);
    expect(await repository.listCategories('EXPENSE')).toHaveLength(5);
    expect(await repository.getSetting('onboarding_complete')).toBe('true');
  });

  it('memisahkan saldo tiap rekening dan menjumlahkannya sebagai saldo utama', async () => {
    await repository.completeOnboarding('Cash', 100_000);
    const accounts = await repository.listAccounts();
    expect(accounts.map((account) => account.name)).toEqual(['BCA', 'DANA', 'GoPay', 'ShopeePay', 'Livin Mandiri', 'Cash']);

    const bca = accounts.find((account) => account.name === 'BCA');
    const cash = accounts.find((account) => account.name === 'Cash');
    const [expenseCategory] = await repository.listCategories('EXPENSE');
    await repository.adjustAccountBalance({ accountId: bca.id, targetBalance: 500_000, date, note: 'Cocokkan saldo BCA' });
    await repository.addTransaction({ accountId: bca.id, categoryId: expenseCategory.id, amount: 125_000, type: 'EXPENSE', date });
    await repository.addAccount({ name: 'OVO', type: 'EWALLET', openingBalance: 50_000 });

    const updated = await repository.listAccounts();
    expect(updated.find((account) => account.id === bca.id).balance).toBe(375_000);
    expect(updated.find((account) => account.id === cash.id).balance).toBe(100_000);
    expect(updated.find((account) => account.name === 'OVO').balance).toBe(50_000);

    const summary = await repository.getDashboard();
    expect(summary.availableBalance).toBe(525_000);
    expect(summary.monthlyIncome).toBe(0);
    expect(summary.monthlyExpense).toBe(125_000);
  });

  it('menyimpan identitas dan saldo rekening sebagai satu perubahan', async () => {
    await repository.completeOnboarding('Cash', 100_000);
    const bca = (await repository.listAccounts()).find((account) => account.name === 'BCA');

    const applied = await repository.saveAccount(bca.id, { name: 'Rekening Gaji', type: 'BANK', targetBalance: 750_000, date });
    expect(applied).toBe(750_000);
    const saved = (await repository.listAccounts()).find((account) => account.id === bca.id);
    expect(saved).toMatchObject({ name: 'Rekening Gaji', balance: 750_000 });

    // Nama baru bentrok dengan rekening lain: seluruh perubahan harus gugur,
    // bukan menyisakan rename yang sudah terlanjur commit seperti dulu.
    await expect(repository.saveAccount(bca.id, { name: 'DANA', type: 'BANK', targetBalance: 5_000, date }))
      .rejects.toThrow('sudah ada');
    const untouched = (await repository.listAccounts()).find((account) => account.id === bca.id);
    expect(untouched).toMatchObject({ name: 'Rekening Gaji', balance: 750_000 });

    // Tanggal invalid ditolak sebelum apa pun ditulis.
    await expect(repository.saveAccount(bca.id, { name: 'Kas Besar', type: 'CASH', targetBalance: 1_000, date: '2026-02-30' }))
      .rejects.toThrow('YYYY-MM-DD');
    expect((await repository.listAccounts()).find((account) => account.id === bca.id).name).toBe('Rekening Gaji');
  });

  it('menyunting rekening tanpa menyentuh saldo ketika target tidak diberikan', async () => {
    await repository.completeOnboarding('Cash', 100_000);
    const cash = (await repository.listAccounts()).find((account) => account.name === 'Cash');

    const applied = await repository.saveAccount(cash.id, { name: 'Dompet', type: 'CASH', date });

    expect(applied).toBe(0);
    expect((await repository.listAccounts()).find((account) => account.id === cash.id)).toMatchObject({ name: 'Dompet', balance: 100_000 });
    // Tidak ada catatan penyesuaian yang dikarang untuk sekadar ganti nama.
    expect(await repository.listTransactions()).toHaveLength(0);
  });

  it('memindahkan uang antar rekening secara atomik tanpa mengubah saldo utama atau arus kas', async () => {
    await repository.completeOnboarding('Cash', 200_000);
    const accounts = await repository.listAccounts();
    const bca = accounts.find((account) => account.name === 'BCA');
    const cash = accounts.find((account) => account.name === 'Cash');
    await repository.adjustAccountBalance({ accountId: bca.id, targetBalance: 500_000, date });

    const before = await repository.getDashboard();
    await repository.transfer({ sourceAccountId: bca.id, destinationAccountId: cash.id, amount: 125_000, date, note: 'Dana belanja' });

    const updated = await repository.listAccounts();
    expect(updated.find((account) => account.id === bca.id).balance).toBe(375_000);
    expect(updated.find((account) => account.id === cash.id).balance).toBe(325_000);
    const after = await repository.getDashboard();
    expect(after.availableBalance).toBe(before.availableBalance);
    expect(after.monthlyIncome).toBe(before.monthlyIncome);
    expect(after.monthlyExpense).toBe(before.monthlyExpense);
    expect((await repository.listTransactions()).filter((item) => item.transaction_kind.startsWith('TRANSFER_'))).toHaveLength(2);
  });

  it('menolak transfer yang akan membuat rekening sumber minus', async () => {
    await repository.completeOnboarding('Cash', 20_000);
    const accounts = await repository.listAccounts();
    const bca = accounts.find((account) => account.name === 'BCA');
    const cash = accounts.find((account) => account.name === 'Cash');
    await expect(repository.transfer({ sourceAccountId: cash.id, destinationAccountId: bca.id, amount: 25_000, date }))
      .rejects.toThrow('Saldo Cash tidak mencukupi');
    expect(await repository.listTransactions()).toHaveLength(0);
  });

  it('tidak membuat ulang rekening bawaan yang sudah diganti nama', async () => {
    await repository.completeOnboarding('Cash', 0);
    const bca = (await repository.listAccounts()).find((account) => account.name === 'BCA');
    await repository.updateAccount(bca.id, { name: 'Rekening Gaji', type: 'BANK' });

    // Migrasi memang aman dijalankan ulang setiap aplikasi dibuka.
    await migrateDatabase(database);
    const names = (await repository.listAccounts()).map((account) => account.name);
    expect(names).toContain('Rekening Gaji');
    expect(names).not.toContain('BCA');
  });

  it('menghapus rekening aktif tanpa menghilangkan riwayat transaksi', async () => {
    await repository.completeOnboarding('Cash', 100_000);
    const cash = (await repository.listAccounts()).find((account) => account.name === 'Cash');
    const [expenseCategory] = await repository.listCategories('EXPENSE');
    await repository.addTransaction({ accountId: cash.id, categoryId: expenseCategory.id, amount: 25_000, type: 'EXPENSE', date });

    await repository.archiveAccount(cash.id);

    expect((await repository.listAccounts()).some((account) => account.id === cash.id)).toBe(false);
    expect(await repository.getAccount(cash.id)).toBeNull();
    expect(await repository.listTransactions()).toEqual([
      expect.objectContaining({ account_name: 'Cash', amount: 25_000 }),
    ]);
    expect((await repository.getDashboard()).availableBalance).toBe(0);
    await expect(repository.archiveAccount(cash.id)).rejects.toThrow('tidak ditemukan');
  });

  it('menjalankan transaksi, utang, piutang, dan tabungan secara konsisten', async () => {
    await repository.completeOnboarding('Dompet utama', 1_000_000);
    const [account] = await repository.listAccounts();
    const [incomeCategory] = await repository.listCategories('INCOME');
    const [expenseCategory] = await repository.listCategories('EXPENSE');

    await repository.addTransaction({ accountId: account.id, categoryId: incomeCategory.id, amount: 500_000, type: 'INCOME', date });
    await repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 100_000, type: 'EXPENSE', date });

    await repository.addDebt({ personName: 'Budi', type: 'DEBT', amount: 300_000 });
    const [debt] = await repository.listDebts('DEBT');
    await repository.payDebt({ debtId: debt.id, accountId: account.id, amount: 100_000, date });
    expect((await repository.getDebt(debt.id)).remaining_amount).toBe(200_000);

    await repository.addDebt({ personName: 'Sari', type: 'RECEIVABLE', amount: 75_000 });
    const [receivable] = await repository.listDebts('RECEIVABLE');
    await repository.payDebt({ debtId: receivable.id, accountId: account.id, amount: 75_000, date });
    expect((await repository.getDebt(receivable.id)).remaining_amount).toBe(0);

    await repository.addSavingsGoal({ name: 'Dana darurat', targetAmount: 500_000 });
    const [goal] = await repository.listSavings();
    await repository.contributeSavings({ goalId: goal.id, accountId: account.id, amount: 200_000, type: 'DEPOSIT', date });
    await repository.contributeSavings({ goalId: goal.id, accountId: account.id, amount: 50_000, type: 'WITHDRAWAL', date });
    expect((await repository.getSavings(goal.id)).current_amount).toBe(150_000);

    const summary = await repository.getDashboard();
    expect(summary.availableBalance).toBe(1_225_000);
    expect(summary.savingsAllocated).toBe(150_000);
    expect(summary.totalBalance).toBe(1_375_000);
    expect(summary.monthlyIncome).toBe(575_000);
    expect(summary.monthlyExpense).toBe(200_000);
  });

  it('menolak data dan relasi invalid tanpa meninggalkan transaksi setengah jadi', async () => {
    await repository.completeOnboarding('Dompet utama', 100_000);
    const account = (await repository.listAccounts()).find((item) => item.name === 'Dompet utama');
    await repository.addDebt({ personName: 'Budi', type: 'DEBT', amount: 50_000 });
    const [debt] = await repository.listDebts('DEBT');
    await expect(repository.payDebt({ debtId: debt.id, accountId: account.id, amount: 60_000, date })).rejects.toThrow('melebihi');
    expect(await repository.listDebtPayments(debt.id)).toHaveLength(0);

    await repository.addSavingsGoal({ name: 'Laptop', targetAmount: 1_000_000 });
    const [goal] = await repository.listSavings();
    await expect(repository.contributeSavings({ goalId: goal.id, accountId: account.id, amount: 1, type: 'WITHDRAWAL', date })).rejects.toThrow('melebihi');
    expect((await repository.getSavings(goal.id)).current_amount).toBe(0);

    await expect(repository.addTransaction({ accountId: 'missing', categoryId: 'missing', amount: 10_000, type: 'EXPENSE', date })).rejects.toThrow('Rekening tidak ditemukan');
    expect(await repository.listTransactions()).toHaveLength(0);
  });

  it('mencegah pembayaran utang ketika saldo rekening tidak mencukupi', async () => {
    await repository.completeOnboarding('Cash', 0);
    const cash = (await repository.listAccounts()).find((account) => account.name === 'Cash');
    const [incomeCategory] = await repository.listCategories('INCOME');
    await repository.addDebt({ personName: 'Budi', type: 'DEBT', amount: 50_000 });
    const [debt] = await repository.listDebts('DEBT');

    await expect(
      repository.payDebt({ debtId: debt.id, accountId: cash.id, amount: 10_000, date }),
    ).rejects.toThrow('Saldo Cash tidak mencukupi');
    expect(await repository.listDebtPayments(debt.id)).toHaveLength(0);
    expect(await repository.listTransactions()).toHaveLength(0);

    await repository.addTransaction({ accountId: cash.id, categoryId: incomeCategory.id, amount: 30_000, type: 'INCOME', date });
    await repository.payDebt({ debtId: debt.id, accountId: cash.id, amount: 10_000, date });

    const payment = (await repository.listTransactions()).find((item) => item.transaction_kind === 'DEBT_PAYMENT');
    expect(payment).toMatchObject({
      account_name: 'Cash',
      amount: 10_000,
      account_balance_after: 20_000,
      note: 'Pembayaran utang kepada Budi',
    });
    expect(payment.created_at).toEqual(expect.any(String));
    expect((await repository.listDebtPayments(debt.id))[0]).toMatchObject({
      account_name: 'Cash',
      amount: 10_000,
      created_at: expect.any(String),
    });
  });

  it('membaca pola pengeluaran tanpa menyalahkan tabungan dan cicilan utang', async () => {
    await repository.completeOnboarding('Dompet utama', 5_000_000);
    const [account] = await repository.listAccounts();
    const [salary] = await repository.listCategories('INCOME');
    const expenseCategories = await repository.listCategories('EXPENSE');
    const food = expenseCategories.find((item) => item.name === 'Makanan');
    const transport = expenseCategories.find((item) => item.name === 'Transportasi');
    const lastMonth = `${previousMonth()}-15`;

    await repository.addTransaction({ accountId: account.id, categoryId: salary.id, amount: 5_000_000, type: 'INCOME', date });
    await repository.addTransaction({ accountId: account.id, categoryId: food.id, amount: 800_000, type: 'EXPENSE', date });
    await repository.addTransaction({ accountId: account.id, categoryId: transport.id, amount: 200_000, type: 'EXPENSE', date });
    await repository.addTransaction({ accountId: account.id, categoryId: food.id, amount: 500_000, type: 'EXPENSE', date: lastMonth });

    // Alokasi tabungan bukan belanja: uangnya masih milik pengguna.
    await repository.addSavingsGoal({ name: 'Dana darurat', targetAmount: 2_000_000 });
    const [goal] = await repository.listSavings();
    await repository.contributeSavings({ goalId: goal.id, accountId: account.id, amount: 300_000, type: 'DEPOSIT', date });

    // Cicilan utang tetap uang keluar, tapi bukan belanja pilihan.
    await repository.addDebt({ personName: 'Budi', type: 'DEBT', amount: 300_000 });
    const [debt] = await repository.listDebts('DEBT');
    await repository.payDebt({ debtId: debt.id, accountId: account.id, amount: 100_000, date });

    const insights = await repository.getInsights();

    expect(insights.income).toBe(5_000_000);
    expect(insights.expense).toBe(1_100_000);
    expect(insights.previousExpense).toBe(500_000);
    expect(insights.debtBurden).toBe(200_000);

    expect(insights.categories[0]).toMatchObject({ name: 'Makanan', amount: 800_000, previousAmount: 500_000, discretionary: true });
    expect(insights.categories.find((item) => item.name === 'Bayar utang')).toMatchObject({ amount: 100_000, discretionary: false });
    expect(insights.categories.some((item) => item.name === 'Dana darurat')).toBe(false);
    expect(insights.largestTransaction).toMatchObject({ name: 'Makanan', amount: 800_000 });
  });

  it('membuat kategori sendiri, menolak duplikat, dan mengarsipkan tanpa menghapus riwayat', async () => {
    await repository.completeOnboarding('Kas', 500_000);
    const account = (await repository.listAccounts()).find((item) => item.name === 'Kas');

    const categoryId = await repository.addCategory({ name: 'Kopi', type: 'EXPENSE', icon: 'coffee', color: '#6F4E37' });
    expect((await repository.listCategories('EXPENSE')).some((item) => item.id === categoryId)).toBe(true);

    await expect(repository.addCategory({ name: '  kopi ', type: 'EXPENSE', icon: 'coffee', color: '#6F4E37' })).rejects.toThrow('sudah ada');
    await expect(repository.addCategory({ name: '   ', type: 'EXPENSE', icon: 'coffee', color: '#6F4E37' })).rejects.toThrow('wajib diisi');

    // Nama yang sama boleh dipakai ulang di tipe berbeda.
    await expect(repository.addCategory({ name: 'Kopi', type: 'INCOME', icon: 'coffee', color: '#6F4E37' })).resolves.toEqual(expect.any(String));

    await repository.addTransaction({ accountId: account.id, categoryId, amount: 25_000, type: 'EXPENSE', date });
    await repository.archiveCategory(categoryId);

    expect((await repository.listCategories('EXPENSE')).some((item) => item.id === categoryId)).toBe(false);
    expect((await repository.listTransactions())[0].category_name).toBe('Kopi');
    await expect(repository.archiveCategory('tidak-ada')).rejects.toThrow('tidak ditemukan');
  });

  it('membangun deret arus kas per rentang tanpa menghitung alokasi tabungan', async () => {
    await repository.completeOnboarding('Dompet utama', 5_000_000);
    const [account] = await repository.listAccounts();
    const [salary] = await repository.listCategories('INCOME');
    const [expenseCategory] = await repository.listCategories('EXPENSE');
    const lastMonth = `${previousMonth()}-15`;

    await repository.addTransaction({ accountId: account.id, categoryId: salary.id, amount: 4_000_000, type: 'INCOME', date });
    await repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 900_000, type: 'EXPENSE', date });
    await repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 700_000, type: 'EXPENSE', date: lastMonth });

    await repository.addSavingsGoal({ name: 'Dana darurat', targetAmount: 2_000_000 });
    const [goal] = await repository.listSavings();
    await repository.contributeSavings({ goalId: goal.id, accountId: account.id, amount: 500_000, type: 'DEPOSIT', date });

    const daily = await repository.getCashflowSeries('1B');
    expect(daily).toHaveLength(30);
    expect(daily[daily.length - 1].bucket).toBe(date);
    // 900rb belanja, alokasi tabungan 500rb tidak ikut.
    expect(daily[daily.length - 1]).toMatchObject({ income: 4_000_000, expense: 900_000 });

    const halfYear = await repository.getCashflowSeries('6B');
    expect(halfYear).toHaveLength(6);
    expect(halfYear[halfYear.length - 1].bucket).toBe(date.slice(0, 7));
    expect(halfYear[halfYear.length - 1].expense).toBe(900_000);
    expect(halfYear.find((point) => point.bucket === previousMonth()).expense).toBe(700_000);

    expect(await repository.getCashflowSeries('3B')).toHaveLength(3);
    expect(await repository.getCashflowSeries('1T')).toHaveLength(12);
  });

  it('menyusun potret bulan lalu dengan beban utang yang direkonstruksi', async () => {
    await repository.completeOnboarding('Dompet utama', 5_000_000);
    const [account] = await repository.listAccounts();
    const [salary] = await repository.listCategories('INCOME');
    const [expenseCategory] = await repository.listCategories('EXPENSE');
    const lastMonth = `${previousMonth()}-10`;

    await repository.addTransaction({ accountId: account.id, categoryId: salary.id, amount: 6_000_000, type: 'INCOME', date: lastMonth });
    await repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 800_000, type: 'EXPENSE', date: lastMonth });
    await repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 500_000, type: 'EXPENSE', date });

    // Utang dibuat hari ini, jadi tidak boleh membebani potret bulan lalu.
    await repository.addDebt({ personName: 'Budi', type: 'DEBT', amount: 3_000_000 });

    const insights = await repository.getInsights();

    expect(insights.debtBurden).toBe(3_000_000);
    expect(insights.previous).not.toBeNull();
    expect(insights.previous.month).toBe(previousMonth());
    expect(insights.previous.income).toBe(6_000_000);
    expect(insights.previous.expense).toBe(800_000);
    expect(insights.previous.debtBurden).toBe(0);
  });

  it('tidak menyertakan potret bulan lalu ketika belum ada catatan', async () => {
    await repository.completeOnboarding('Dompet utama', 1_000_000);
    const account = (await repository.listAccounts()).find((item) => item.name === 'Dompet utama');
    const [expenseCategory] = await repository.listCategories('EXPENSE');
    await repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 50_000, type: 'EXPENSE', date });

    expect((await repository.getInsights()).previous).toBeNull();
  });

  it('menyaring riwayat per bulan, per tahun, dan per jenis', async () => {
    await repository.completeOnboarding('Dompet utama', 5_000_000);
    const [account] = await repository.listAccounts();
    const [salary] = await repository.listCategories('INCOME');
    const [expenseCategory] = await repository.listCategories('EXPENSE');
    const lastMonth = `${previousMonth()}-12`;
    const year = date.slice(0, 4);
    const thisMonth = date.slice(0, 7);

    await repository.addTransaction({ accountId: account.id, categoryId: salary.id, amount: 3_000_000, type: 'INCOME', date });
    await repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 250_000, type: 'EXPENSE', date, note: 'kopi pagi' });
    await repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 400_000, type: 'EXPENSE', date: lastMonth });

    expect(await repository.listTransactions()).toHaveLength(3);
    expect(await repository.listTransactions({ period: thisMonth })).toHaveLength(2);
    expect(await repository.listTransactions({ period: previousMonth() })).toHaveLength(1);
    expect(await repository.listTransactions({ type: 'INCOME' })).toHaveLength(1);
    expect(await repository.listTransactions({ period: thisMonth, type: 'EXPENSE' })).toHaveLength(1);
    expect(await repository.listTransactions({ search: 'kopi' })).toHaveLength(1);
    expect(await repository.listTransactions({ period: '1999-01' })).toHaveLength(0);

    // Prefiks tahun harus mencakup seluruh bulan di tahun itu.
    const wholeYear = await repository.listTransactions({ period: year });
    const sameYear = [thisMonth, previousMonth()].filter((month) => month.startsWith(year)).length;
    expect(wholeYear).toHaveLength(sameYear === 2 ? 3 : 2);

    const months = await repository.listTransactionMonths();
    expect(months[0]).toBe(thisMonth);
    expect(months).toContain(previousMonth());
  });

  it('memperlakukan % dan _ sebagai huruf biasa, bukan wildcard LIKE', async () => {
    await repository.completeOnboarding('Dompet utama', 5_000_000);
    const account = (await repository.listAccounts()).find((item) => item.name === 'Dompet utama');
    const [expenseCategory] = await repository.listCategories('EXPENSE');
    const add = (note) => repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 10_000, type: 'EXPENSE', date, note });
    await add('diskon 50% kopi');
    await add('transfer_gaji');
    await add('belanja biasa');

    // Dulu keduanya jadi wildcard dan mengembalikan seluruh riwayat.
    expect((await repository.listTransactions({ search: '%' })).map((row) => row.note)).toEqual(['diskon 50% kopi']);
    expect((await repository.listTransactions({ search: '_' })).map((row) => row.note)).toEqual(['transfer_gaji']);
    expect(await repository.listTransactions({ search: 'a_a' })).toHaveLength(0);
    expect(await repository.listTransactions({ search: '50%' })).toHaveLength(1);
    // Kotak cari kosong tetap berarti "tanpa penyaring".
    expect(await repository.listTransactions({ search: '   ' })).toHaveLength(3);
  });

  it('menghormati batas baris yang diminta pemanggil', async () => {
    await repository.completeOnboarding('Dompet utama', 5_000_000);
    const account = (await repository.listAccounts()).find((item) => item.name === 'Dompet utama');
    const [expenseCategory] = await repository.listCategories('EXPENSE');
    for (let index = 0; index < 7; index += 1) {
      await repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 10_000, type: 'EXPENSE', date, note: `catatan ${index}` });
    }

    expect(await repository.listTransactions({ limit: 3 })).toHaveLength(3);
    expect(await repository.listTransactions()).toHaveLength(7);
    // Ringkasan hanya menampilkan lima baris teratas dan tidak boleh menarik lebih.
    expect((await repository.getDashboard()).recentTransactions).toHaveLength(5);
  });

  it('tetap menerima pemanggilan lama dengan kata kunci sebagai argumen', async () => {
    await repository.completeOnboarding('Dompet utama', 100_000);
    const account = (await repository.listAccounts()).find((item) => item.name === 'Dompet utama');
    const [expenseCategory] = await repository.listCategories('EXPENSE');
    await repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 20_000, type: 'EXPENSE', date, note: 'bensin' });

    expect(await repository.listTransactions('bensin')).toHaveLength(1);
    expect(await repository.listTransactions('tidak ada')).toHaveLength(0);
  });

  it('menolak pengeluaran yang melebihi saldo rekening', async () => {
    // DESIGN.md §11 melarang saldo negatif diam-diam. Transfer dan pembayaran
    // utang sudah dijaga; pengeluaran biasa dulu lolos begitu saja.
    await repository.completeOnboarding('Dompet utama', 100_000);
    const account = (await repository.listAccounts()).find((item) => item.name === 'Dompet utama');
    const [expenseCategory] = await repository.listCategories('EXPENSE');

    await expect(
      repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 150_000, type: 'EXPENSE', date }),
    ).rejects.toThrow('tidak mencukupi');

    // Tidak ada transaksi setengah jadi, dan saldonya utuh.
    expect(await repository.listTransactions()).toHaveLength(0);
    expect((await repository.listAccounts()).find((item) => item.name === 'Dompet utama').balance).toBe(100_000);

    // Tepat sebesar saldo tetap boleh.
    await repository.addTransaction({ accountId: account.id, categoryId: expenseCategory.id, amount: 100_000, type: 'EXPENSE', date });
    expect((await repository.listAccounts()).find((item) => item.name === 'Dompet utama').balance).toBe(0);
  });

  it('menolak nominal di luar jangkauan aman dengan pesan yang tepat', async () => {
    // Regresi: nominal raksasa dulu dilaporkan sebagai "harus lebih dari Rp0".
    await repository.completeOnboarding('Dompet utama', 100_000);
    const account = (await repository.listAccounts()).find((item) => item.name === 'Dompet utama');
    const [income] = await repository.listCategories('INCOME');

    await expect(
      repository.addTransaction({ accountId: account.id, categoryId: income.id, amount: 1e22, type: 'INCOME', date }),
    ).rejects.toThrow('terlalu besar');
  });

  it('mengekspor lalu memulihkan backup lengkap', async () => {
    await repository.completeOnboarding('Kas', 250_000);
    const source = await repository.exportBackup();
    const restoredDatabase = new TestDatabase();
    await migrateDatabase(restoredDatabase);
    const restored = new FinanceRepository(restoredDatabase);

    await restored.replaceFromBackup(source);
    const accounts = await restored.listAccounts();
    expect(accounts.find((account) => account.name === 'Kas')).toMatchObject({ opening_balance: 250_000 });
    // Backup harus memulihkan persis apa yang diekspor, termasuk rekening bawaan.
    expect(accounts.map((account) => account.name).sort()).toEqual(
      (await repository.listAccounts()).map((account) => account.name).sort(),
    );
    expect(await restored.getSetting('onboarding_complete')).toBe('true');
    restoredDatabase.close();
  });

  it('memulihkan arus-dummy-data.json dengan saldo BCA 4,5 juta dan data analisis lengkap', async () => {
    jest.useFakeTimers().setSystemTime(new Date(2026, 11, 30, 12, 0));
    try {
      validateBackup(dummyBackup);
      await repository.replaceFromBackup(dummyBackup);

      const accounts = await repository.listAccounts();
      const bca = accounts.find((account) => account.name === 'BCA');
      expect(bca?.balance).toBe(4_500_000);
      expect(accounts.every((account) => account.balance >= 0)).toBe(true);

      const [insights, series6B, series1B, heatmap, budgetHealth, debts, savings, recipients] = await Promise.all([
        repository.getInsights(),
        repository.getCashflowSeries('6B'),
        repository.getCashflowSeries('1B'),
        repository.getDailySpendingHeatmap('2026-12'),
        repository.getBudgetHealth('2026-12-30'),
        repository.listDebts(),
        repository.listSavings(),
        repository.listTransferRecipients(),
      ]);

      expect(insights.income).toBeGreaterThan(0);
      expect(insights.expense).toBeGreaterThan(0);
      expect(insights.previous).not.toBeNull();
      expect(evaluateHealth(insights).score).not.toBeNull();
      expect(series6B).toHaveLength(6);
      expect(series1B).toHaveLength(30);
      expect(heatmap.some((cell) => cell.amount > 0)).toBe(true);
      expect(budgetHealth.status).toBe('estimated');
      expect(debts.length).toBe(3);
      expect(savings.length).toBe(3);
      expect(recipients.length).toBe(2);
    } finally {
      jest.useRealTimers();
    }
  });
});
