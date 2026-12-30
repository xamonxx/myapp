import { AVAILABLE_AGENT_ACTIONS } from './agent-contract';
import { buildSystemPrompt } from './system-prompt';
import type { FinancialContextSnapshot } from './types';

const snapshot = {
  currency: 'IDR',
  currentDate: '2026-09-14',
  dashboard: { availableBalance: 100000, totalBalance: 120000, monthlyIncome: 500000, monthlyExpense: 300000, netCashflow: 200000, activeDebt: 0, receivable: 0, savingsAllocated: 20000, recentTransactions: [] },
  budgetHealth: { status: 'OK', title: 'Aman', detail: 'Cukup', daysLeft: 7 },
  insights: { month: '2026-09', income: 500000, expense: 300000, previousExpense: 250000, categories: [], largestTransaction: null, debtBurden: 0, daysElapsed: 14, daysInMonth: 30, previous: null },
  accounts: [{ id: 'bca', name: 'BCA', type: 'BANK', opening_balance: 0, balance: 100000 }],
  categories: [{ id: 'food', name: 'Makanan', type: 'EXPENSE', icon: 'food', color: '#D06A42', is_system: 1 }],
  recentTransactions: [],
  debts: [],
  receivables: [],
  savingsGoals: [],
  transferRecipients: [],
} as unknown as FinancialContextSnapshot;

describe('buildSystemPrompt', () => {
  it('menyertakan instruksi inti, tanggal, snapshot, percakapan, dan daftar aksi', () => {
    const prompt = buildSystemPrompt({
      currentDate: '2026-09-14',
      userMessage: 'Catat makan 35000 dari BCA',
      financialSnapshot: snapshot,
      availableActions: AVAILABLE_AGENT_ACTIONS,
      recentConversation: [{ role: 'assistant', content: 'Siap.' }],
    });

    expect(prompt).toContain('Kamu adalah Arus AI');
    expect(prompt).toContain('"currentDate": "2026-09-14"');
    expect(prompt).toContain('"userMessage": "Catat makan 35000 dari BCA"');
    expect(prompt).toContain('"accounts"');
    expect(prompt).toContain('"create_transaction"');
    expect(prompt).toContain('"content": "Siap."');
    expect(prompt).toContain('Jangan hanya menyalin data');
    expect(prompt).toContain('jelaskan maknanya');
    expect(prompt).toContain('satu saran atau pertanyaan lanjutan');
    expect(prompt).toContain('Gunakan gaya bahasa Indonesia natural dengan "aku" dan "kamu"');
    expect(prompt).toContain('hangat seperti pasangan yang perhatian');
    expect(prompt).toContain('Jangan menyebut diri sebagai pacar');
    expect(prompt).toContain('Aplikasi sudah mengirim pesan proses kecil');
    expect(prompt).toContain('Jangan mengulang pembuka proses');
    expect(prompt).toContain('gunakan tabel Markdown sederhana');
    expect(prompt).toContain('grafik teks ASCII');
    expect(prompt).toContain('Letakkan kesimpulan sebelum detail');
    expect(prompt).toContain('transkrip voice note');
    expect(prompt).toContain('hasil scan foto');
    expect(prompt).toContain('Untuk struk belanja');
    expect(prompt).toContain('Untuk bukti transfer keluar');
  });
});
