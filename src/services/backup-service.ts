import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { FinanceRepository, validateBackup } from '@/database/repository';
import { localTodayIso } from '@/utils/date';

type WebAssetLike = {
  uri: string;
  file?: { text?: () => Promise<string> };
};

export async function shareBackup(repository: FinanceRepository) {
  const payload = await repository.exportBackup();
  const filename = `arus-backup-${localTodayIso()}.json`;
  const json = JSON.stringify(payload, null, 2);

  if (Platform.OS === 'web') {
    const doc = (globalThis as { document?: Document }).document;
    const urlApi = (globalThis as { URL?: typeof URL }).URL;
    if (!doc || !urlApi?.createObjectURL) {
      throw new Error('Unduhan file tidak didukung di browser ini.');
    }
    const blob = new Blob([json], { type: 'application/json' });
    const objectUrl = urlApi.createObjectURL(blob);
    const link = doc.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    doc.body.appendChild(link);
    link.click();
    doc.body.removeChild(link);
    setTimeout(() => urlApi.revokeObjectURL(objectUrl), 1000);
    return;
  }

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Berbagi file tidak tersedia di perangkat ini.');
  }
  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  file.write(json);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Simpan backup Arus' });
}

async function readPickedAssetText(asset: WebAssetLike) {
  if (Platform.OS === 'web') {
    if (typeof asset.file?.text === 'function') return asset.file.text();
    const response = await fetch(asset.uri);
    if (!response.ok) throw new Error('File backup tidak dapat dibaca.');
    return response.text();
  }
  return new File(asset.uri).text();
}

export async function pickAndRestoreBackup(repository: FinanceRepository) {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
  if (result.canceled || !result.assets?.length) return false;
  const rawText = await readPickedAssetText(result.assets[0] as WebAssetLike);
  let payload: unknown;
  try {
    payload = JSON.parse(rawText);
  } catch {
    throw new Error('File yang dipilih bukan JSON backup yang valid.');
  }
  validateBackup(payload);
  await repository.replaceFromBackup(payload);
  return true;
}
