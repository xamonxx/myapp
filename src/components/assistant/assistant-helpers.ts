import type { ChatMessage, ReceiptExtractionResult } from '@/ai/types';

export type StagedReceiptImage = {
  uri: string;
  base64: string;
  mimeType: string;
};

export function messageId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function isCancelled(error: unknown) {
  return error instanceof Error && (error.message === 'REQUEST_CANCELLED' || error.name === 'AbortError');
}

export function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60).toString().padStart(2, '0');
  const rest = Math.max(0, seconds % 60).toString().padStart(2, '0');
  return `${minutes}:${rest}`;
}

export function formatMessageTime(iso: string) {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export function confidenceLabel(confidence?: ChatMessage['confidence']) {
  if (confidence === 'high') return 'Yakin';
  if (confidence === 'medium') return 'Cukup yakin';
  if (confidence === 'low') return 'Perlu cek';
  return null;
}

export function receiptDocumentLabel(type: ReceiptExtractionResult['documentType']) {
  if (type === 'receipt') return 'Struk belanja';
  if (type === 'transfer_proof') return 'Bukti transfer';
  if (type === 'bank_history') return 'Riwayat bank';
  if (type === 'purchase_note') return 'Bukti pembelian';
  return 'Dokumen belum jelas';
}

export function receiptSummary(extraction: ReceiptExtractionResult) {
  const rows = [
    ['Jenis', receiptDocumentLabel(extraction.documentType)],
    ['Nama', extraction.merchantName ?? extraction.destinationName ?? '-'],
    ['Tanggal', extraction.transactionDate ?? '-'],
    ['Total', extraction.totalAmount === null ? '-' : `Rp ${extraction.totalAmount.toLocaleString('id-ID')}`],
    ['Keyakinan', confidenceLabel(extraction.confidence) ?? extraction.confidence],
  ];
  return [
    '**Hasil scan foto**',
    'Aku sudah baca bagian pentingnya begini:',
    '',
    '| Data | Isi |',
    '| --- | --- |',
    ...rows.map(([label, value]) => `| ${label} | ${value} |`),
    extraction.warnings.length ? `\n**Catatan**\n${extraction.warnings.map((warning) => `- ${warning}`).join('\n')}` : '',
  ].filter(Boolean).join('\n');
}
