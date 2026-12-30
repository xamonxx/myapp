import { MAX_AMOUNT } from '@/utils/currency';
import { normalizeRecipient } from '@/utils/recipient';
import type {
  AgentAction,
  AiChatResponse,
  AiConfidence,
  AvailableActionDefinition,
} from './types';

export const AVAILABLE_AGENT_ACTIONS: AvailableActionDefinition[] = [
  { type: 'create_transaction', description: 'Catat pemasukan atau pengeluaran biasa.', requiredFields: ['accountId', 'categoryId', 'amount', 'transactionType', 'date'] },
  { type: 'create_transfer', description: 'Pindahkan uang antar rekening milik pengguna.', requiredFields: ['sourceAccountId', 'destinationAccountId', 'amount', 'date'] },
  { type: 'create_external_transfer', description: 'Catat transfer ke penerima luar dengan kategori pengeluaran.', requiredFields: ['sourceAccountId', 'categoryId', 'recipient', 'amount', 'date'] },
  { type: 'create_account', description: 'Buat rekening baru.', requiredFields: ['name', 'accountType', 'openingBalance'] },
  { type: 'create_category', description: 'Buat kategori pemasukan atau pengeluaran.', requiredFields: ['name', 'transactionType', 'icon', 'color'] },
  { type: 'create_debt_or_receivable', description: 'Buat catatan utang atau piutang.', requiredFields: ['personName', 'debtType', 'amount'] },
  { type: 'pay_debt_or_receivable', description: 'Catat pembayaran utang atau penerimaan piutang.', requiredFields: ['debtId', 'accountId', 'amount', 'date'] },
  { type: 'create_savings_goal', description: 'Buat target tabungan.', requiredFields: ['name', 'targetAmount'] },
  { type: 'contribute_savings', description: 'Catat setoran atau penarikan target tabungan.', requiredFields: ['goalId', 'accountId', 'amount', 'contributionType', 'date'] },
  { type: 'adjust_account_balance', description: 'Sesuaikan saldo rekening memakai balance adjustment.', requiredFields: ['accountId', 'targetBalance', 'date'] },
];

const ACTION_TYPES = new Set(AVAILABLE_AGENT_ACTIONS.map((action) => action.type));
const ACCOUNT_TYPES = new Set(['CASH', 'BANK', 'EWALLET', 'OTHER']);
const TRANSACTION_TYPES = new Set(['INCOME', 'EXPENSE']);
const DEBT_TYPES = new Set(['DEBT', 'RECEIVABLE']);
const CONTRIBUTION_TYPES = new Set(['DEPOSIT', 'WITHDRAWAL']);
const CONFIDENCE = new Set<AiConfidence>(['high', 'medium', 'low']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function requiredString(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Aksi AI kehilangan ${key}.`);
  return value.trim();
}

function optionalString(record: Record<string, unknown>, key: string) {
  const value = record[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new Error(`Aksi AI memiliki ${key} yang tidak valid.`);
  const trimmed = value.trim();
  return trimmed || undefined;
}

function requiredAmount(record: Record<string, unknown>, key: string, allowZero = false) {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < (allowZero ? 0 : 1) || value > MAX_AMOUNT) {
    throw new Error(`Aksi AI memiliki nominal ${key} yang tidak valid.`);
  }
  return value;
}

function optionalAmount(record: Record<string, unknown>, key: string, fallback = 0) {
  const value = record[key];
  if (value === undefined || value === null) return fallback;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > MAX_AMOUNT) {
    throw new Error(`Aksi AI memiliki nominal ${key} yang tidak valid.`);
  }
  return value;
}

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function requiredDate(record: Record<string, unknown>, key: string) {
  const value = requiredString(record, key);
  if (!isCalendarDate(value)) throw new Error(`Aksi AI memiliki ${key} yang bukan tanggal YYYY-MM-DD valid.`);
  return value;
}

function optionalDate(record: Record<string, unknown>, key: string) {
  const value = optionalString(record, key);
  if (value && !isCalendarDate(value)) throw new Error(`Aksi AI memiliki ${key} yang bukan tanggal YYYY-MM-DD valid.`);
  return value;
}

function enumValue<T extends string>(record: Record<string, unknown>, key: string, options: Set<string>) {
  const value = requiredString(record, key);
  if (!options.has(value)) throw new Error(`Aksi AI memiliki ${key} yang tidak didukung.`);
  return value as T;
}

export function validateAgentAction(value: unknown): AgentAction {
  if (!isRecord(value)) throw new Error('Aksi AI harus berupa object.');
  const type = requiredString(value, 'type') as AgentAction['type'];
  if (!ACTION_TYPES.has(type)) throw new Error(`Aksi AI tidak dikenal: ${type}.`);
  const rationale = optionalString(value, 'rationale');

  if (type === 'create_transaction') {
    return {
      type,
      rationale,
      accountId: requiredString(value, 'accountId'),
      categoryId: requiredString(value, 'categoryId'),
      amount: requiredAmount(value, 'amount'),
      transactionType: enumValue(value, 'transactionType', TRANSACTION_TYPES),
      date: requiredDate(value, 'date'),
      note: optionalString(value, 'note'),
    };
  }
  if (type === 'create_transfer') {
    const sourceAccountId = requiredString(value, 'sourceAccountId');
    const destinationAccountId = requiredString(value, 'destinationAccountId');
    if (sourceAccountId === destinationAccountId) {
      throw new Error('Aksi AI memiliki rekening asal dan tujuan transfer yang sama.');
    }
    return {
      type,
      rationale,
      sourceAccountId,
      destinationAccountId,
      amount: requiredAmount(value, 'amount'),
      date: requiredDate(value, 'date'),
      note: optionalString(value, 'note'),
    };
  }
  if (type === 'create_external_transfer') {
    const recipient = value.recipient;
    if (!isRecord(recipient)) throw new Error('Aksi AI kehilangan data penerima.');
    const normalizedRecipient = normalizeRecipient({
      bank_name: requiredString(recipient, 'bank_name'),
      account_number: requiredString(recipient, 'account_number'),
      account_holder: requiredString(recipient, 'account_holder'),
    });
    const amount = requiredAmount(value, 'amount');
    const fee = optionalAmount(value, 'fee', 0);
    if (amount + fee > MAX_AMOUNT) {
      throw new Error('Total transfer dan biaya admin melebihi batas nominal maksimal.');
    }
    return {
      type,
      rationale,
      sourceAccountId: requiredString(value, 'sourceAccountId'),
      categoryId: requiredString(value, 'categoryId'),
      recipient: {
        id: optionalString(recipient, 'id'),
        ...normalizedRecipient,
      },
      amount,
      fee,
      date: requiredDate(value, 'date'),
      note: optionalString(value, 'note'),
    };
  }
  if (type === 'create_account') {
    return {
      type,
      rationale,
      name: requiredString(value, 'name'),
      accountType: enumValue(value, 'accountType', ACCOUNT_TYPES),
      openingBalance: requiredAmount(value, 'openingBalance', true),
    };
  }
  if (type === 'create_category') {
    const color = requiredString(value, 'color');
    if (!/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(color)) {
      throw new Error('Aksi AI memiliki warna kategori yang bukan kode hex.');
    }
    return {
      type,
      rationale,
      name: requiredString(value, 'name'),
      transactionType: enumValue(value, 'transactionType', TRANSACTION_TYPES),
      icon: requiredString(value, 'icon'),
      color,
    };
  }
  if (type === 'create_debt_or_receivable') {
    return {
      type,
      rationale,
      personName: requiredString(value, 'personName'),
      debtType: enumValue(value, 'debtType', DEBT_TYPES),
      amount: requiredAmount(value, 'amount'),
      dueDate: optionalDate(value, 'dueDate'),
      note: optionalString(value, 'note'),
    };
  }
  if (type === 'pay_debt_or_receivable') {
    return {
      type,
      rationale,
      debtId: requiredString(value, 'debtId'),
      accountId: requiredString(value, 'accountId'),
      amount: requiredAmount(value, 'amount'),
      date: requiredDate(value, 'date'),
      note: optionalString(value, 'note'),
    };
  }
  if (type === 'create_savings_goal') {
    return {
      type,
      rationale,
      name: requiredString(value, 'name'),
      targetAmount: requiredAmount(value, 'targetAmount'),
      deadline: optionalDate(value, 'deadline'),
      note: optionalString(value, 'note'),
    };
  }
  if (type === 'contribute_savings') {
    return {
      type,
      rationale,
      goalId: requiredString(value, 'goalId'),
      accountId: requiredString(value, 'accountId'),
      amount: requiredAmount(value, 'amount'),
      contributionType: enumValue(value, 'contributionType', CONTRIBUTION_TYPES),
      date: requiredDate(value, 'date'),
      note: optionalString(value, 'note'),
    };
  }
  return {
    type,
    rationale,
    accountId: requiredString(value, 'accountId'),
    targetBalance: requiredAmount(value, 'targetBalance', true),
    date: requiredDate(value, 'date'),
    note: optionalString(value, 'note'),
  };
}

function stripJsonFence(raw: string) {
  return raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
}

export function parseAiChatResponse(raw: string): AiChatResponse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonFence(raw));
  } catch {
    throw new Error('Respons AI bukan JSON valid.');
  }
  if (!isRecord(parsed)) throw new Error('Respons AI harus berupa object.');
  const message = typeof parsed.message === 'string' ? parsed.message.trim() : '';
  if (!message) throw new Error('Respons AI tidak memiliki pesan.');
  const confidence = typeof parsed.confidence === 'string' && CONFIDENCE.has(parsed.confidence as AiConfidence)
    ? parsed.confidence as AiConfidence
    : 'medium';
  const proposedActions = Array.isArray(parsed.proposedActions)
    ? parsed.proposedActions.map(validateAgentAction)
    : [];
  const clarifyingQuestion = typeof parsed.clarifyingQuestion === 'string' && parsed.clarifyingQuestion.trim()
    ? parsed.clarifyingQuestion.trim()
    : null;
  return {
    message,
    confidence,
    needsConfirmation: Boolean(parsed.needsConfirmation || proposedActions.length),
    proposedActions,
    clarifyingQuestion,
  };
}
