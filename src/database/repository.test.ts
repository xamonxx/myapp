import { validateBackup } from './repository';

const validBackup = {
  app: 'Arus' as const,
  backupVersion: 1 as const,
  schemaVersion: 1,
  createdAt: '2026-08-21T00:00:00.000Z',
  currency: 'IDR' as const,
  data: {
    accounts: [], categories: [], transactions: [], debts: [], debt_payments: [],
    savings_goals: [], savings_contributions: [], settings: [],
  },
};

describe('backup validation', () => {
  it('accepts complete Arus backup', () => {
    expect(() => validateBackup(validBackup)).not.toThrow();
  });

  it('rejects corrupted financial amounts before restore', () => {
    const corrupted = {
      ...validBackup,
      data: { ...validBackup.data, transactions: [{ amount: -10 }] },
    };
    expect(() => validateBackup(corrupted)).toThrow('nominal transaksi tidak valid');
  });

  it('rejects incomplete backup', () => {
    expect(() => validateBackup({ ...validBackup, data: { accounts: [] } })).toThrow('Data backup tidak lengkap');
  });
});
