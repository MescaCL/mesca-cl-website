import 'server-only';

export const BOOK_CURRENCIES = ['NGN', 'USD', 'GBP', 'EUR'] as const;
export type BookCurrency = typeof BOOK_CURRENCIES[number];

const COUNTRY_CURRENCY: Record<string, BookCurrency> = {
  NG: 'NGN',
  US: 'USD',
  GB: 'GBP',
  IE: 'EUR', DE: 'EUR', FR: 'EUR', IT: 'EUR', ES: 'EUR', PT: 'EUR',
  NL: 'EUR', BE: 'EUR', LU: 'EUR', AT: 'EUR', FI: 'EUR', GR: 'EUR',
  CY: 'EUR', MT: 'EUR', SK: 'EUR', SI: 'EUR', EE: 'EUR', LV: 'EUR',
  LT: 'EUR', HR: 'EUR',
};

const COUNTRY_NAMES: Record<string, string> = {
  NG: 'Nigeria', US: 'United States', GB: 'United Kingdom', IE: 'Ireland',
  DE: 'Germany', FR: 'France', IT: 'Italy', ES: 'Spain', PT: 'Portugal',
  NL: 'Netherlands', BE: 'Belgium', LU: 'Luxembourg', AT: 'Austria',
  FI: 'Finland', GR: 'Greece', CY: 'Cyprus', MT: 'Malta', SK: 'Slovakia',
  SI: 'Slovenia', EE: 'Estonia', LV: 'Latvia', LT: 'Lithuania', HR: 'Croatia',
};

export function getCountryCurrency(countryCode: string | null | undefined): BookCurrency {
  const code = String(countryCode ?? '').trim().toUpperCase();
  return COUNTRY_CURRENCY[code] ?? (code ? 'USD' : 'NGN');
}

export function getCountryName(countryCode: string | null | undefined): string {
  const code = String(countryCode ?? '').trim().toUpperCase();
  return COUNTRY_NAMES[code] ?? (code ? 'International' : 'Nigeria');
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
