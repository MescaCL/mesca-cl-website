'use client';

import { useState } from 'react';

type PaymentMethod = {
  currency: string;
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
  campaignId: string;
  paymentMethods: PaymentMethod[];
  initialCurrency: string;
  countryName: string;
}

const LABELS: Array<[keyof PaymentMethod, string]> = [
  ['bank_name', 'Bank name'],
  ['account_holder', 'Account holder'],
  ['account_number', 'Account number'],
  ['account_type', 'Account type'],
  ['ach_routing_number', 'ACH routing number'],
  ['wire_routing_number', 'Wire routing number'],
  ['sort_code', 'Sort code'],
  ['iban', 'IBAN'],
  ['swift_bic', 'SWIFT / BIC'],
  ['bank_address', 'Bank address'],
];

export function SupportContributionForm({ campaignId, paymentMethods, initialCurrency, countryName }: Props) {
  const [currency, setCurrency] = useState(paymentMethods.some(method => method.currency === initialCurrency) ? initialCurrency : paymentMethods[0]?.currency ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const selected = paymentMethods.find((method) => method.currency === currency);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!selected) {
      setError('There are no active payment details for this currency yet.');
      return;
    }
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    form.set('campaignId', campaignId);
    form.set('currency', currency);
    setSubmitting(true);
    try {
      const response = await fetch('/api/support/contributions', { method: 'POST', body: form });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message ?? 'Could not submit your confirmation.');
      setMessage(payload.reference ? `${payload.message} Reference: ${payload.reference}` : payload.message);
      formElement.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit your confirmation.');
    } finally {
      setSubmitting(false);
    }
  }

  if (paymentMethods.length === 0) {
    return <div className="mt-5 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Payment instructions are being prepared. Please check back later.</div>;
  }

  return (
    <div className="mt-6 rounded-xl border border-border bg-muted/20 p-4 sm:p-5">
      <h3 className="font-display text-base font-semibold">Support this campaign</h3>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">We detected your location as {countryName} and selected {currency || 'your available'} as the suggested payment currency. You can switch to another available currency below at any time. Choose a currency to see the matching bank details.</p>

      <label className="mt-4 block text-xs font-medium">Choose another payment currency if you prefer
        <select value={currency} onChange={(event) => setCurrency(event.target.value)} className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
          {paymentMethods.map((method) => <option key={method.currency} value={method.currency}>{method.currency === 'NGN' ? 'NGN — Nigerian naira' : method.currency === 'USD' ? 'USD — US dollar' : method.currency === 'GBP' ? 'GBP — British pound' : method.currency === 'EUR' ? 'EUR — Euro' : method.currency}</option>)}
        </select>
      </label>

      {selected && (
        <div className="mt-4 rounded-xl border border-primary/20 bg-background p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Bank transfer details</p>
              <p className="mt-1 font-display text-lg font-semibold">{selected.currency} account</p>
            </div>
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{selected.currency}</span>
          </div>
          <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {LABELS.filter(([key]) => Boolean(selected[key])).map(([key, label]) => (
              <div key={key} className="min-w-0 rounded-lg bg-muted/35 p-3">
                <dt className="text-[11px] font-medium text-muted-foreground">{label}</dt>
                <dd className="mt-1 break-all text-sm font-semibold leading-relaxed">{selected[key]}</dd>
              </div>
            ))}
          </dl>
          {selected.payment_instructions && <p className="mt-3 rounded-lg border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">{selected.payment_instructions}</p>}
        </div>
      )}

      <form onSubmit={submit} className="mt-5 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium">Name <span className="font-normal text-muted-foreground">(optional)</span>
            <input name="name" maxLength={160} autoComplete="name" className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="Your name" />
          </label>
          <label className="block text-xs font-medium">Email address <span className="font-normal text-muted-foreground">(optional)</span>
            <input name="email" type="email" maxLength={200} autoComplete="email" className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="Your email address" />
            <span className="mt-1 block text-xs font-normal leading-relaxed text-muted-foreground">We would really love to thank you personally. Your email will only be used for a private thank-you and important updates about your support.</span>
          </label>
        </div>
        <label className="flex items-start gap-2 text-sm leading-relaxed">
          <input name="anonymous" type="checkbox" value="yes" className="mt-1 h-4 w-4 rounded border-input" />
          <span><strong className="font-medium">Keep my support anonymous</strong><span className="block text-xs text-muted-foreground">Your name will not be shown publicly. You can still leave your email if you would like a private thank-you.</span></span>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium">Amount transferred ({currency})
            <input name="amount" type="number" min="0.01" step="0.01" required className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="Amount transferred" />
          </label>
          <label className="block text-xs font-medium">Bank transaction reference <span className="font-normal text-muted-foreground">(optional)</span>
            <input name="transactionReference" maxLength={160} className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="If your bank provided one" />
          </label>
        </div>
        <label className="block text-xs font-medium">Transfer receipt / confirmation <span className="font-normal text-muted-foreground">(optional)</span>
          <input name="receipt" type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="mt-1.5 block w-full rounded-md border border-input bg-background p-2 text-xs file:mr-3 file:rounded file:border-0 file:bg-muted file:px-3 file:py-1.5 file:text-xs" />
          <span className="mt-1 block font-normal text-muted-foreground">If available: JPG, PNG, WebP or PDF · maximum 3 MB</span>
        </label>
        <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">{error}</p>}
        {message && <p role="status" className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-xs text-foreground">{message}</p>}
        <button type="submit" disabled={submitting || !selected} className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60">
          {submitting ? 'Submitting…' : 'Submit payment confirmation'}
        </button>
        <p className="text-xs leading-relaxed text-muted-foreground">Thank you for being part of this journey. Your details help me identify and acknowledge your transfer. A receipt is optional.</p>
      </form>
    </div>
  );
}
