import { parseAiChatResponse, validateAgentAction } from './agent-contract';

describe('AI agent contract', () => {
  it('menerima respons JSON valid dengan draft transaksi', () => {
    const response = parseAiChatResponse(JSON.stringify({
      message: 'Aku siapkan draft pengeluaran makan.',
      confidence: 'high',
      needsConfirmation: true,
      clarifyingQuestion: null,
      proposedActions: [{
        type: 'create_transaction',
        accountId: 'bca',
        categoryId: 'food',
        amount: 35000,
        transactionType: 'EXPENSE',
        date: '2026-09-14',
        note: 'Makan siang',
      }],
    }));

    expect(response.needsConfirmation).toBe(true);
    expect(response.proposedActions[0]).toMatchObject({ type: 'create_transaction', amount: 35000 });
  });

  it('membersihkan code fence JSON dari provider', () => {
    expect(parseAiChatResponse('```json\n{"message":"Siap","confidence":"medium","needsConfirmation":false,"proposedActions":[],"clarifyingQuestion":null}\n```').message).toBe('Siap');
  });

  it('menolak nominal pecahan agar ledger tetap integer rupiah', () => {
    expect(() => validateAgentAction({
      type: 'create_transaction',
      accountId: 'bca',
      categoryId: 'food',
      amount: 12500.5,
      transactionType: 'EXPENSE',
      date: '2026-09-14',
    })).toThrow('nominal amount');
  });

  it('menolak action tidak dikenal', () => {
    expect(() => validateAgentAction({ type: 'delete_everything' })).toThrow('tidak dikenal');
  });
});
