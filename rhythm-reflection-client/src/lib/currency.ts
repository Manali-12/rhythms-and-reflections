/** Shared currency codes + locale-aware formatting for Finance / Coin Jars. */

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'JPY' | string;

export const CURRENCY_OPTIONS: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: 'INR', label: 'INR ₹', symbol: '₹' },
  { code: 'USD', label: 'USD $', symbol: '$' },
  { code: 'EUR', label: 'EUR €', symbol: '€' },
  { code: 'GBP', label: 'GBP £', symbol: '£' },
  { code: 'JPY', label: 'JPY ¥', symbol: '¥' },
];

/** Guess a sensible default from the browser locale (e.g. en-IN → INR). */
export function detectLocaleCurrency(): CurrencyCode {
  try {
    const loc = Intl.DateTimeFormat().resolvedOptions().locale || navigator.language || 'en-US';
    const region = loc.split(/[-_]/)[1]?.toUpperCase();
    const byRegion: Record<string, CurrencyCode> = {
      IN: 'INR',
      US: 'USD',
      GB: 'GBP',
      UK: 'GBP',
      JP: 'JPY',
      DE: 'EUR',
      FR: 'EUR',
      ES: 'EUR',
      IT: 'EUR',
      NL: 'EUR',
      IE: 'EUR',
      AT: 'EUR',
      BE: 'EUR',
      PT: 'EUR',
      AU: 'USD',
      CA: 'USD',
    };
    if (region && byRegion[region]) return byRegion[region];
    if (loc.toLowerCase().includes('in')) return 'INR';
  } catch {
    /* ignore */
  }
  return 'USD';
}

export function formatMoney(n: number, currency: CurrencyCode = 'USD', opts?: { fractionDigits?: number }) {
  const digits = opts?.fractionDigits ?? (currency === 'JPY' ? 0 : 0);
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: currency || 'USD',
      maximumFractionDigits: digits,
      minimumFractionDigits: digits,
    }).format(n || 0);
  } catch {
    const sym = CURRENCY_OPTIONS.find((c) => c.code === currency)?.symbol ?? currency;
    return `${sym}${Math.round(n || 0).toLocaleString()}`;
  }
}
