import { buildReceiptAgentMessage, parseReceiptExtractionResponse } from './receipt-extraction';

describe('receipt extraction contract', () => {
  it('menerima hasil scan struk valid', () => {
    const extraction = parseReceiptExtractionResponse(JSON.stringify({
      documentType: 'receipt',
      merchantName: 'Warung Nasi',
      transactionDate: '2026-09-14',
      totalAmount: 35000,
      subtotalAmount: 33000,
      taxAmount: 2000,
      serviceFeeAmount: null,
      discountAmount: 0,
      transferFeeAmount: null,
      sourceAccountHint: 'BCA',
      destinationName: null,
      destinationBank: null,
      destinationAccountNumber: null,
      paymentMethodHint: 'Debit BCA',
      confidence: 'high',
      warnings: [],
      items: [{ name: 'Nasi ayam', quantity: 1, unitPrice: 35000, total: 35000, categoryHint: 'Makanan' }],
    }));

    expect(extraction).toMatchObject({
      documentType: 'receipt',
      merchantName: 'Warung Nasi',
      totalAmount: 35000,
      confidence: 'high',
    });
    expect(extraction.items[0]).toMatchObject({ name: 'Nasi ayam', total: 35000 });
  });

  it('menolak nominal pecahan dari hasil vision', () => {
    expect(() => parseReceiptExtractionResponse(JSON.stringify({
      documentType: 'receipt',
      totalAmount: 12500.5,
      confidence: 'medium',
      warnings: [],
      items: [],
    }))).toThrow('nominal totalAmount');
  });

  it('membangun pesan agen dari ekstraksi foto', () => {
    const message = buildReceiptAgentMessage({
      userInstruction: 'Catat dari BCA',
      extraction: {
        documentType: 'transfer_proof',
        merchantName: null,
        transactionDate: '2026-09-14',
        totalAmount: 100000,
        subtotalAmount: null,
        taxAmount: null,
        serviceFeeAmount: null,
        discountAmount: null,
        transferFeeAmount: 2500,
        sourceAccountHint: 'BCA',
        destinationName: 'Budi',
        destinationBank: 'BRI',
        destinationAccountNumber: '123456',
        paymentMethodHint: null,
        items: [],
        confidence: 'medium',
        warnings: ['Nomor rekening sebagian terlihat.'],
      },
    });

    expect(message).toContain('Instruksi user untuk foto: Catat dari BCA');
    expect(message).toContain('create_external_transfer');
    expect(message).toContain('"documentType":"transfer_proof"');
  });
});
