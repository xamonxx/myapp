import { digitsOnly, formatMoney, parseMoney } from './currency';

describe('currency helpers', () => {
  it('keeps ledger values as positive integer rupiah', () => {
    expect(parseMoney('Rp 1.250.000')).toBe(1_250_000);
    expect(Number.isSafeInteger(parseMoney('1250000'))).toBe(true);
  });

  it('normalizes formatted input', () => {
    expect(digitsOnly('Rp 98.750')).toBe('98750');
    expect(formatMoney(98_750)).toContain('98.750');
  });
});
