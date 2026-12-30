import type {
  Account,
  Category,
  DashboardSummary,
  Debt,
  FinancialInsights,
  SavingsGoal,
  TransactionItem,
  TransactionType,
  TransferRecipient,
} from '@/database/types';
import type { BudgetHealth } from '@/utils/budget-health';

export type AiProviderConfig = {
  baseUrl: string;
  apiKey: string;
  /**
   * Backward-compatible alias for provider configs saved before multimodal
   * support. New writes keep this equal to chatModel.
   */
  model: string;
  chatModel: string;
  transcriptionModel: string;
  visionModel: string;
  capabilities?: AiProviderCapabilities;
};

export type AiCapabilityName = 'chat' | 'transcription' | 'vision';

export type AiCapabilityStatus = {
  supported: boolean;
  message: string;
};

export type AiProviderCapabilities = Record<AiCapabilityName, AiCapabilityStatus> & {
  checkedAt: string;
};

export type ChatMessageAttachment =
  | { type: 'voice'; label: string; transcript?: string }
  | { type: 'image'; label: string; uri: string; extraction?: ReceiptExtractionResult };

export type ReceiptDocumentType = 'receipt' | 'transfer_proof' | 'bank_history' | 'purchase_note' | 'unknown';

export type ReceiptItem = {
  name: string;
  quantity: number | null;
  unitPrice: number | null;
  total: number;
  categoryHint: string | null;
};

export type ReceiptExtractionResult = {
  documentType: ReceiptDocumentType;
  merchantName: string | null;
  transactionDate: string | null;
  totalAmount: number | null;
  subtotalAmount: number | null;
  taxAmount: number | null;
  serviceFeeAmount: number | null;
  discountAmount: number | null;
  transferFeeAmount: number | null;
  sourceAccountHint: string | null;
  destinationName: string | null;
  destinationBank: string | null;
  destinationAccountNumber: string | null;
  paymentMethodHint: string | null;
  items: ReceiptItem[];
  confidence: AiConfidence;
  warnings: string[];
};

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  attachment?: ChatMessageAttachment;
  confidence?: AiConfidence;
  proposedActions?: AgentAction[];
  proposedActionStatus?: 'pending' | 'saved';
};

export type AiConfidence = 'high' | 'medium' | 'low';

export type FinancialContextSnapshot = {
  currency: 'IDR';
  currentDate: string;
  dashboard: DashboardSummary;
  budgetHealth: BudgetHealth;
  insights: FinancialInsights;
  accounts: Account[];
  categories: (Category & { is_system: number })[];
  recentTransactions: TransactionItem[];
  debts: Debt[];
  receivables: Debt[];
  savingsGoals: SavingsGoal[];
  transferRecipients: TransferRecipient[];
};

type BaseAction<T extends string> = {
  type: T;
  rationale?: string;
};

export type CreateTransactionAction = BaseAction<'create_transaction'> & {
  accountId: string;
  categoryId: string;
  amount: number;
  transactionType: TransactionType;
  date: string;
  note?: string;
};

export type CreateTransferAction = BaseAction<'create_transfer'> & {
  sourceAccountId: string;
  destinationAccountId: string;
  amount: number;
  date: string;
  note?: string;
};

export type CreateExternalTransferAction = BaseAction<'create_external_transfer'> & {
  sourceAccountId: string;
  categoryId: string;
  recipient: {
    id?: string;
    bank_name: string;
    account_number: string;
    account_holder: string;
  };
  amount: number;
  fee?: number;
  date: string;
  note?: string;
};

export type CreateAccountAction = BaseAction<'create_account'> & {
  name: string;
  accountType: Account['type'];
  openingBalance: number;
};

export type CreateCategoryAction = BaseAction<'create_category'> & {
  name: string;
  transactionType: TransactionType;
  icon: string;
  color: string;
};

export type CreateDebtOrReceivableAction = BaseAction<'create_debt_or_receivable'> & {
  personName: string;
  debtType: 'DEBT' | 'RECEIVABLE';
  amount: number;
  dueDate?: string;
  note?: string;
};

export type PayDebtOrReceivableAction = BaseAction<'pay_debt_or_receivable'> & {
  debtId: string;
  accountId: string;
  amount: number;
  date: string;
  note?: string;
};

export type CreateSavingsGoalAction = BaseAction<'create_savings_goal'> & {
  name: string;
  targetAmount: number;
  deadline?: string;
  note?: string;
};

export type ContributeSavingsAction = BaseAction<'contribute_savings'> & {
  goalId: string;
  accountId: string;
  amount: number;
  contributionType: 'DEPOSIT' | 'WITHDRAWAL';
  date: string;
  note?: string;
};

export type AdjustAccountBalanceAction = BaseAction<'adjust_account_balance'> & {
  accountId: string;
  targetBalance: number;
  date: string;
  note?: string;
};

export type AgentAction =
  | CreateTransactionAction
  | CreateTransferAction
  | CreateExternalTransferAction
  | CreateAccountAction
  | CreateCategoryAction
  | CreateDebtOrReceivableAction
  | PayDebtOrReceivableAction
  | CreateSavingsGoalAction
  | ContributeSavingsAction
  | AdjustAccountBalanceAction;

export type AiChatResponse = {
  message: string;
  confidence: AiConfidence;
  needsConfirmation: boolean;
  proposedActions: AgentAction[];
  clarifyingQuestion: string | null;
};

export type AvailableActionDefinition = {
  type: AgentAction['type'];
  description: string;
  requiredFields: string[];
};
