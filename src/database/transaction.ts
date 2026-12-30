import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';

type TransactionCapableDatabase = SQLiteDatabase & {
  withExclusiveTransactionAsync(task: (transaction: SQLiteDatabase) => Promise<void>): Promise<void>;
};

const txQueues = new WeakMap<SQLiteDatabase, Promise<void>>();

/**
 * Menserialisasi seluruh transaksi per instance database agar koneksi tunggal
 * di Web tidak saling tumpang-tindih (BEGIN/ROLLBACK) dan penulisan di Native
 * tidak bertabrakan memicu SQLITE_BUSY.
 */
export function withFinanceTransaction(db: SQLiteDatabase, task: (transaction: SQLiteDatabase) => Promise<void>) {
  const previous = txQueues.get(db) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(async () => {
    if (Platform.OS === 'web') {
      await db.withTransactionAsync(async () => {
        await task(db);
      });
      return;
    }

    await (db as TransactionCapableDatabase).withExclusiveTransactionAsync(task);
  });

  const tail = next.catch(() => undefined);
  txQueues.set(db, tail);
  return next;
}
