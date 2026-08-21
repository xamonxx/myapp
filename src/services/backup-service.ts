import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { FinanceRepository, validateBackup } from '@/database/repository';

export async function shareBackup(repository: FinanceRepository) {
  const payload = await repository.exportBackup();
  const file = new File(Paths.cache, `arus-backup-${payload.createdAt.slice(0, 10)}.json`);
  file.create({ overwrite: true });
  file.write(JSON.stringify(payload, null, 2));
  if (!(await Sharing.isAvailableAsync())) throw new Error('Berbagi file tidak tersedia di perangkat ini.');
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Simpan backup Arus' });
}

export async function pickAndRestoreBackup(repository: FinanceRepository) {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
  if (result.canceled) return false;
  const payload = JSON.parse(new File(result.assets[0].uri).textSync()) as unknown;
  validateBackup(payload);
  await repository.replaceFromBackup(payload);
  return true;
}
