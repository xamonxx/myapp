import { useSQLiteContext } from 'expo-sqlite';
import { useMemo } from 'react';

import { FinanceRepository } from './repository';

export function useRepository() {
  const database = useSQLiteContext();
  return useMemo(() => new FinanceRepository(database), [database]);
}
