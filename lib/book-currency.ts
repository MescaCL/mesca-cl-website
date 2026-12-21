import 'server-only';

export const BOOK_CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR'] as const;
export type BookCurrency = typeof BOOK_CURRENCIES[number];

const COUNTRY_CURRENCY: Record<string, BookCurrency> = {
  NG: 'NGN',
  US: 'USD',
  GB: 'GBP',
  AD: 'EUR', AT: 'EUR', BE: 'EUR', BG: 'EUR', CY: 'EUR', DE: 'EUR',
  EE: 'EUR', ES: 'EUR', FI: 'EUR', FR: 'EUR', GR: 'EUR', HR: 'EUR',
  IE: 'EUR', IT: 'EUR', LT: 'EUR', LU: 'EUR', LV: 'EUR', MC: 'EUR',
  MT: 'EUR', NL: 'EUR', PT: 'EUR', SI: 'EUR', SK: 'EUR', SM: 'EUR',
  VA: 'EUR', XK: 'EUR', ME: 'EUR',
};

export function getCountryCurrency(countryCode: string | null | undefined): BookCurrency {
  const code = String(countryCode ?? '').trim().toUpperCase();
  return COUNTRY_CURRENCY[code] ?? (code ? 'USD' : 'NGN');
}

export function getCountryName(countryCode: string | null | undefined): string {
  const code = String(countryCode ?? '').trim().toUpperCase();
  if (!code) return 'your location';
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) ?? 'your location';
  } catch {
    return 'your location';
  }
}

/**
 * Returns the live indicative rate for one unit of NGN in the target currency.
 * Rates are cached for one hour by Next.js. NGN is always exactly 1.
 */
export async function getNgnExchangeRate(currency: BookCurrency): Promise<number> {
  if (currency === 'NGN') return 1;
  const response = await fetch('https://open.er-api.com/v6/latest/NGN', {
    next: { revalidate: 3600 },
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) throw new Error('The currency conversion service is unavailable.');
  const payload = await response.json() as { result?: string; rates?: Record<string, number> };
  const rate = Number(payload.rates?.[currency]);
  if (payload.result !== 'success' || !Number.isFinite(rate) || rate <= 0) {
    throw new Error('A current exchange rate is not available for ' + currency + '.');
  }
  return rate;
}
