import { amountProblem, clampAmountInput, digitsOnly, formatCompactMoney, formatMoney, MAX_AMOUNT, nextMoneyDigits, parseMoney } from './currency';

describe('currency helpers', () => {
  it('keeps ledger values as positive integer rupiah', () => {
    expect(parseMoney('Rp 1.250.000')).toBe(1_250_000);
    expect(Number.isSafeInteger(parseMoney('1250000'))).toBe(true);
  });

  it('normalizes formatted input', () => {
    expect(digitsOnly('Rp 98.750')).toBe('98750');
    expect(formatMoney(98_750)).toContain('98.750');
  });

  it('never renders a stray decimal on compact amounts', () => {
    expect(formatCompactMoney(0)).not.toContain(',0');
    expect(formatCompactMoney(0)).toBe(formatMoney(0));
    expect(formatCompactMoney(12_000_000)).not.toContain(',0');
    expect(formatCompactMoney(-2_500)).toBe(formatMoney(-2_500));
  });

  it('keeps meaningful precision on large compact amounts', () => {
    expect(formatCompactMoney(1_500_000)).toContain('1,5');
  });
});

describe('batas nominal', () => {
  it('clamps typed input to the digit ceiling', () => {
    // Persis yang diketik pengguna di layar: 9 berulang sampai meluber.
    expect(clampAmountInput('9999999999999999999999')).toBe('999999999999');
    expect(clampAmountInput('Rp 1.200.000')).toBe('1200000');
    expect(clampAmountInput('000123')).toBe('123');
    expect(clampAmountInput('abc')).toBe('');
  });

  it('never returns an unsafe integer from parseMoney', () => {
    const parsed = parseMoney('9999999999999999999999');
    expect(Number.isSafeInteger(parsed)).toBe(true);
    expect(parsed).toBe(MAX_AMOUNT);
  });

  it('explains an oversized amount instead of calling it zero', () => {
    // Regresi: dulu nominal raksasa memicu "Nominal harus lebih dari Rp0."
    const problem = amountProblem(1e22);
    expect(problem).toContain('terlalu besar');
    expect(problem).not.toContain('Rp0');
  });

  it('accepts an amount at the ceiling and rejects one above it', () => {
    expect(amountProblem(MAX_AMOUNT)).toBeNull();
    expect(amountProblem(MAX_AMOUNT + 1)).toContain('terlalu besar');
  });

  it('reports an empty or zero amount plainly', () => {
    expect(amountProblem(0)).toBe('Masukkan nominal lebih dari Rp0.');
  });

  it('surfaces a contextual limit before the global one', () => {
    expect(amountProblem(500, { max: 300, reason: 'Melebihi sisa utang.' })).toBe('Melebihi sisa utang.');
    expect(amountProblem(200, { max: 300, reason: 'Melebihi sisa utang.' })).toBeNull();
  });

  it('deletes the preceding digit when backspace removes a thousands separator dot', () => {
    expect(nextMoneyDigits('1000', '1000')).toBe('');
    expect(nextMoneyDigits('1050', '1050')).toBe('50');
    expect(nextMoneyDigits('1234567', '1.234567')).toBe('123567');
    expect(nextMoneyDigits('', '0')).toBe('');
    expect(nextMoneyDigits('1000', '1.0005')).toBe('10005');
  });
});
