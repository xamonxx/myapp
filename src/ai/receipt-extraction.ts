import { MAX_AMOUNT } from '@/utils/currency';
import type { AiConfidence, ReceiptDocumentType, ReceiptExtractionResult, ReceiptItem } from './types';

const DOCUMENT_TYPES = new Set<ReceiptDocumentType>(['receipt', 'transfer_proof', 'bank_history', 'purchase_note', 'unknown']);
const CONFIDENCE = new Set<AiConfidence>(['high', 'medium', 'low']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function optionalString(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') throw new Error(`Hasil scan memiliki ${key} yang tidak valid.`);
  const trimmed = value.trim();
  return trimmed || null;
}

function optionalAmount(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (value === undefined || value === null) return null;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > MAX_AMOUNT) {
    throw new Error(`Hasil scan memiliki nominal ${key} yang tidak valid.`);
  }
  return value;
}

function optionalDate(record: Record<string, unknown>, key: string) {
  const value = optionalString(record, key);
  if (!value) return value;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new Error(`Hasil scan memiliki ${key} yang bukan tanggal YYYY-MM-DD valid.`);
  }
  return value;
}

function parseItem(value: unknown): ReceiptItem | null {
  if (!isRecord(value)) throw new Error('Item struk harus berupa object.');
  const rawName = optionalString(value, 'name');
  const total = optionalAmount(value, 'total') ?? 0;
  if (!rawName && total <= 0) return null;
  const name = rawName ?? 'Item';
  const quantity = value.quantity === null || value.quantity === undefined
    ? null
    : typeof value.quantity === 'number' && Number.isFinite(value.quantity) && value.quantity >= 0
      ? value.quantity
      : (() => { throw new Error('Quantity item struk tidak valid.'); })();

  return {
    name,
    quantity,
    unitPrice: optionalAmount(value, 'unitPrice'),
    total,
    categoryHint: optionalString(value, 'categoryHint'),
  };
}

function stripJsonFence(raw: string) {
  return raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
}

export function parseReceiptExtractionResponse(raw: string): ReceiptExtractionResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonFence(raw));
  } catch {
    throw new Error('Hasil scan AI bukan JSON valid.');
  }
  if (!isRecord(parsed)) throw new Error('Hasil scan AI harus berupa object.');

  const documentType = typeof parsed.documentType === 'string' && DOCUMENT_TYPES.has(parsed.documentType as ReceiptDocumentType)
    ? parsed.documentType as ReceiptDocumentType
    : 'unknown';
  const confidence = typeof parsed.confidence === 'string' && CONFIDENCE.has(parsed.confidence as AiConfidence)
    ? parsed.confidence as AiConfidence
    : 'low';
  const warnings = Array.isArray(parsed.warnings)
    ? parsed.warnings.filter((warning): warning is string => typeof warning === 'string').map((warning) => warning.trim()).filter(Boolean)
    : [];
  const items = Array.isArray(parsed.items)
    ? parsed.items.map(parseItem).filter((item): item is ReceiptItem => item !== null)
    : [];

  return {
    documentType,
    merchantName: optionalString(parsed, 'merchantName'),
    transactionDate: optionalDate(parsed, 'transactionDate'),
    totalAmount: optionalAmount(parsed, 'totalAmount'),
    subtotalAmount: optionalAmount(parsed, 'subtotalAmount'),
    taxAmount: optionalAmount(parsed, 'taxAmount'),
    serviceFeeAmount: optionalAmount(parsed, 'serviceFeeAmount'),
    discountAmount: optionalAmount(parsed, 'discountAmount'),
    transferFeeAmount: optionalAmount(parsed, 'transferFeeAmount'),
    sourceAccountHint: optionalString(parsed, 'sourceAccountHint'),
    destinationName: optionalString(parsed, 'destinationName'),
    destinationBank: optionalString(parsed, 'destinationBank'),
    destinationAccountNumber: optionalString(parsed, 'destinationAccountNumber'),
    paymentMethodHint: optionalString(parsed, 'paymentMethodHint'),
    items,
    confidence,
    warnings,
  };
}

export function buildReceiptExtractionPrompt(currentDate: string) {
  return `Kamu adalah mesin OCR dan parser finansial untuk aplikasi Arus.

Tugas kamu:
- Baca foto struk belanja, bukti pembelian, bukti transfer, atau riwayat transfer.
- Ekstrak data nyata yang terlihat saja. Jangan mengarang ID rekening aplikasi.
- Semua nominal Rupiah Indonesia harus integer.
- Semua tanggal domain pakai YYYY-MM-DD. Jika tanggal tidak terlihat, pakai null.
- Jika gambar bukan dokumen finansial, set documentType "unknown", confidence "low", dan jelaskan di warnings.
- currentDate: ${currentDate}

Format respons wajib JSON valid tanpa markdown:
{
  "documentType": "receipt | transfer_proof | bank_history | purchase_note | unknown",
  "merchantName": null atau string,
  "transactionDate": null atau "YYYY-MM-DD",
  "totalAmount": null atau integer,
  "subtotalAmount": null atau integer,
  "taxAmount": null atau integer,
  "serviceFeeAmount": null atau integer,
  "discountAmount": null atau integer,
  "transferFeeAmount": null atau integer,
  "sourceAccountHint": null atau string,
  "destinationName": null atau string,
  "destinationBank": null atau string,
  "destinationAccountNumber": null atau string,
  "paymentMethodHint": null atau string,
  "items": [{ "name": string, "quantity": null atau number, "unitPrice": null atau integer, "total": integer, "categoryHint": null atau string }],
  "confidence": "high | medium | low",
  "warnings": []
}`;
}

export function buildReceiptAgentMessage(input: {
  extraction: ReceiptExtractionResult;
  userInstruction?: string;
}) {
  const instruction = input.userInstruction?.trim();
  return [
    instruction ? `Instruksi user untuk foto: ${instruction}` : 'User mengirim foto dokumen finansial.',
    'Hasil ekstraksi foto berikut harus dianalisis.',
    'Jika datanya cukup, buat draft aksi finansial yang aman memakai availableActions.',
    'Untuk struk belanja, biasanya create_transaction EXPENSE satu total transaksi dengan catatan ringkas item.',
    'Untuk bukti transfer ke pihak luar, gunakan create_external_transfer hanya jika sumber rekening, penerima, nominal, dan kategori cukup jelas; jika kurang, tanyakan klarifikasi paling penting.',
    `Hasil ekstraksi JSON: ${JSON.stringify(input.extraction)}`,
  ].join('\n');
}
