export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
}

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$' },
  { code: 'EUR', name: 'Euro', symbol: '€' },
  { code: 'GBP', name: 'British Pound', symbol: '£' },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳' },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM' },
  { code: 'THB', name: 'Thai Baht', symbol: '฿' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'AED' },
];

const currencyMap = new Map<string, CurrencyInfo>(
  SUPPORTED_CURRENCIES.map((currency) => [currency.code, currency])
);

export function getCurrencyInfo(code: string): CurrencyInfo {
  return currencyMap.get(code.toUpperCase()) ?? {
    code: code.toUpperCase(),
    name: code.toUpperCase(),
    symbol: code.toUpperCase(),
  };
}

export function formatCurrency(amount: number, currencyCode: string = 'USD'): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    const info = getCurrencyInfo(currencyCode);
    return `${info.symbol}${amount.toFixed(2)}`;
  }
}

export function formatAmountWithCode(
  amount: number,
  currencyCode: string = 'USD',
  options?: { signed?: boolean }
): string {
  const rounded = Math.round(amount * 100) / 100;
  const abs = Math.abs(rounded);
  const isWhole = Math.abs(abs - Math.round(abs)) < 0.001;
  const numberText = isWhole
    ? Math.round(abs).toLocaleString(undefined)
    : abs.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const code = (currencyCode || 'USD').toUpperCase();
  if (options?.signed) {
    if (rounded > 0.009) return `+${numberText} ${code}`;
    if (rounded < -0.009) return `-${numberText} ${code}`;
    return `0 ${code}`;
  }
  return rounded < -0.009 ? `-${numberText} ${code}` : `${numberText} ${code}`;
}

export function getNonZeroCurrencyEntries(
  balances: Record<string, number>
): { currencyCode: string; amount: number }[] {
  return Object.entries(balances)
    .map(([currencyCode, amount]) => ({
      currencyCode: currencyCode.toUpperCase(),
      amount: Math.round(amount * 100) / 100,
    }))
    .filter((entry) => Math.abs(entry.amount) >= 0.01)
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
}

export function formatMultiCurrencyBalances(
  balances: Record<string, number>,
  options?: { signed?: boolean; emptyText?: string; separator?: string }
): string {
  const entries = getNonZeroCurrencyEntries(balances);
  if (entries.length === 0) {
    return options?.emptyText ?? 'Settled';
  }
  const separator = options?.separator ?? ', ';
  return entries
    .map((entry) =>
      formatAmountWithCode(entry.amount, entry.currencyCode, { signed: options?.signed ?? true })
    )
    .join(separator);
}

export function mergeCurrencyMaps(
  ...maps: Record<string, number>[]
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const map of maps) {
    for (const [rawCode, rawAmount] of Object.entries(map)) {
      const code = rawCode.toUpperCase();
      result[code] = Math.round(((result[code] || 0) + Number(rawAmount)) * 100) / 100;
    }
  }
  return result;
}
