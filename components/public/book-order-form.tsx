'use client';

import { useState } from 'react';

type CurrencyOption = {
  currency: 'NGN' | 'USD' | 'GBP' | 'EUR';
  rate: number;
  amount: number;
  account_holder: string | null;
  account_number: string | null;
  account_type: string | null;
  bank_name: string | null;
  ach_routing_number: string | null;
  wire_routing_number: string | null;
  sort_code: string | null;
  iban: string | null;
  swift_bic: string | null;
  bank_address: string | null;
  payment_instructions: string | null;
};

interface Props {
  bookId: string;
  bookTitle: string;
  priceNgn: number;
  countryName: string;
  initialCurrency: CurrencyOption['currency'];
  currencyOptions: CurrencyOption[];
}

function money(amount: number, currency: CurrencyOption['currency']) {
  return new Intl.NumberFormat('en', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'NGN' ? 0 : 2,
  }).format(amount);
}

export function BookOrderForm({ bookId, bookTitle, priceNgn, countryName, initialCurrency, currencyOptions }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [currency, setCurrency] = useState<CurrencyOption['currency']>(initialCurrency);
  const [result, setResult] = useState<{ reference: string; amount: number; currency: CurrencyOption['currency'] } | null>(null);
  const payment = currencyOptions.find(option => option.currency === currency) ?? currencyOptions[0] ?? null;
  const amount = payment?.amount ?? priceNgn;

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    form.set('bookId', bookId);
    form.set('currency', payment?.currency ?? 'NGN');
    try {
      const response = await fetch('/api/book-orders', { method: 'POST', body: form });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'Could not submit your order.');
      setResult({ reference: payload.reference, amount: payload.amount, currency: payload.currency });
      formElement.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit your order.');
    } finally { setBusy(false); }
  }

  if (result) return (
    <section className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6 sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Order received · pending verification</p>
      <h2 className="mt-3 font-display text-2xl font-semibold">Thank you for choosing this book.</h2>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">Your order for <strong>{bookTitle}</strong> has been recorded. Your complete book will only be unlocked after Mesca CL independently confirms the transfer in the receiving account.</p>
      <div className="mt-5 rounded-xl bg-background p-4"><p className="text-xs text-muted-foreground">Order reference</p><p className="mt-1 font-mono text-lg font-semibold">{result.reference}</p><p className="mt-3 text-xs text-muted-foreground">Amount submitted</p><p className="mt-1 text-lg font-semibold">{money(result.amount, result.currency)}</p></div>
      <p className="mt-4 text-sm text-muted-foreground">Please keep your order reference. You will receive your personalized book-access email after payment verification.</p>
    </section>
  );

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Your selected book</p>
        <h2 className="mt-2 font-display text-xl font-semibold">{bookTitle}</h2>
        <p className="mt-2 text-2xl font-semibold">{payment ? money(amount, payment.currency) : money(priceNgn, 'NGN')}</p>
        <p className="mt-1 text-xs text-muted-foreground">Digital edition · one-time payment{payment && payment.currency !== 'NGN' ? ' · converted from the publisher’s NGN price' : ''}</p>
        {currencyOptions.length > 1 && (
          <label className="mt-4 block text-xs font-medium">Checkout currency
            <select value={currency} onChange={event => setCurrency(event.target.value as CurrencyOption['currency'])} className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm">
              {currencyOptions.map(option => <option key={option.currency} value={option.currency}>{option.currency} {option.currency === 'NGN' ? '— Nigerian naira' : option.currency === 'USD' ? '— US dollar' : option.currency === 'GBP' ? '— British pound' : '— Euro'}</option>)}
            </select>
          </label>
        )}
        {payment && payment.currency !== 'NGN' && <p className="mt-3 text-xs leading-5 text-muted-foreground">Converted from the NGN book price using the latest available exchange rate. The final bank-transfer amount is shown above and saved with your order.</p>}
        {!payment && <p className="mt-3 text-sm text-amber-700">No enabled payment account is available for checkout at the moment.</p>}
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Make your bank transfer</h2>
        {payment ? <>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            {([
              ['Bank / provider', payment.bank_name],
              ['Account name', payment.account_holder],
              ['Account number', payment.account_number],
              ['Account type', payment.account_type],
              ['ACH routing number', payment.ach_routing_number],
              ['Wire routing number', payment.wire_routing_number],
              ['Sort code', payment.sort_code],
              ['IBAN', payment.iban],
              ['SWIFT / BIC', payment.swift_bic],
              ['Bank address', payment.bank_address],
            ] as const).filter(([, value]) => Boolean(value)).map(([label, value]) => (
              <div key={label} className="rounded-lg bg-muted/40 p-3">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 break-all text-sm font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">Transfer the exact amount shown above to the account details for your selected currency. Then upload a screenshot or PDF receipt and submit your details. The bank transfer reference is optional. Mesca CL will independently verify the payment before releasing the complete digital book.</p>
        </> : <p className="mt-3 text-sm text-amber-700">Payment details have not been configured for an available currency. Please contact us.</p>}
        <p className="mt-4 text-xs leading-6 text-muted-foreground">After transferring the exact amount shown above, upload your receipt to enable order submission. Submitting a receipt does not automatically unlock the book; payments are checked against the receiving account.</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Your details</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium">Full name<input name="name" required minLength={2} maxLength={160} autoComplete="name" className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="Your full name"/></label>
          <label className="text-xs font-medium">Email address<input name="email" type="email" required maxLength={200} autoComplete="email" className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="you@example.com"/></label>
          <label className="text-xs font-medium">Phone number<input name="phone" type="tel" required maxLength={40} autoComplete="tel" className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="+234..."/></label>
          <label className="text-xs font-medium">WhatsApp number <span className="font-normal text-muted-foreground">(optional)</span><input name="whatsapp" type="tel" maxLength={40} className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="+234..."/></label>
          <label className="text-xs font-medium sm:col-span-2">Country<input name="country" required defaultValue={countryName} maxLength={100} autoComplete="country-name" className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="Your country"/></label>
          <label className="text-xs font-medium sm:col-span-2">Bank transfer reference <span className="font-normal text-muted-foreground">(if available)</span><input name="paymentReference" maxLength={160} className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="Transaction ID / narration"/></label>
          <label className="text-xs font-medium sm:col-span-2">Payment receipt <span className="font-normal text-destructive">(required · JPG, PNG, WebP or PDF · max 3 MB)</span><input name="receipt" type="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className="mt-1.5 block w-full rounded-lg border border-input bg-background p-2 text-xs file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-2"/></label>
        </div>
        <label className="hidden" aria-hidden="true">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off"/></label>
        {error && <p role="alert" className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
        <button type="submit" disabled={busy || !payment} className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Submitting your order…' : 'Submit order for verification'}</button>
      </div>
    </form>
  );
}
