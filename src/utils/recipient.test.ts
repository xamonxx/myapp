import { maskAccountNumber, normalizeRecipient } from './recipient';

describe('validasi penerima', () => {
  const recipient = { bank_name: ' bri ', account_number: '0012 3456-7890', account_holder: ' Budi   Santoso ' };
  it('menormalisasi spasi tanpa menghilangkan nol depan', () => {
    expect(normalizeRecipient(recipient)).toEqual({ bank_name: 'BRI', account_number: '001234567890', account_holder: 'Budi Santoso' });
    expect(maskAccountNumber('001234567890')).toBe('**** 7890');
  });
  it.each(['12', '12ab345', '1'.repeat(35)])('menolak nomor rekening invalid: %s', (account_number) => {
    expect(() => normalizeRecipient({ ...recipient, account_number })).toThrow('Nomor rekening');
  });
  it('menolak nama bank dan pemilik kosong', () => {
    expect(() => normalizeRecipient({ ...recipient, bank_name: ' ' })).toThrow('Nama bank');
    expect(() => normalizeRecipient({ ...recipient, account_holder: ' ' })).toThrow('Nama pemilik');
  });
});
