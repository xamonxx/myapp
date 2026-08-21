const currency = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatMoney(amount: number) {
  return currency.format(amount).replace(/\s/g, ' ');
}

export function formatCompactMoney(amount: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(amount);
}

export function digitsOnly(value: string) {
  return value.replace(/\D/g, '');
}

export function parseMoney(value: string) {
  const digits = digitsOnly(value);
  return digits ? Number.parseInt(digits, 10) : 0;
}

export function formatMoneyInput(value: string) {
  const amount = parseMoney(value);
  return amount ? new Intl.NumberFormat('id-ID').format(amount) : '';
}
