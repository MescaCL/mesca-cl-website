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
}

const LABELS: Array<[keyof PaymentMethod, string]> = [
  ['account_holder', 'Account holder'],
  ['account_number', 'Account number'],
  ['account_type', 'Account type'],
  ['bank_name', 'Bank name'],
  ['ach_routing_number', 'ACH routing number'],
  ['wire_routing_number', 'Wire routing number'],
  ['sort_code', 'Sort code'],
  ['iban', 'IBAN'],
  ['swift_bic', 'SWIFT / BIC'],
  ['bank_address', 'Bank address'],
];

export function SupportContributionForm({ campaignId, paymentMethods }: Props) {
  const [currency, setCurrency] = useState(paymentMethods[0]?.currency ?? '');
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
      <p className="mt-1 text-xs text-muted-foreground">Choose a currency, make your transfer, then share your transaction reference. A receipt is welcome but optional.</p>

      <label className="mt-4 block text-xs font-medium">Payment currency
        <select value={currency} onChange={(event) => setCurrency(event.target.value)} className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
          {paymentMethods.map((method) => <option key={method.currency} value={method.currency}>{method.currency}</option>)}
        </select>
      </label>

      {selected && (
        <div className="mt-4 rounded-lg border border-border bg-background p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Transfer details · {selected.currency}</p>
          <dl className="space-y-2 text-sm">
            {LABELS.filter(([key]) => Boolean(selected[key])).map(([key, label]) => (
              <div key={key} className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="max-w-[65%] break-words text-right font-medium">{selected[key]}</dd>
              </div>
            ))}
          </dl>
          {selected.payment_instructions && <p className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">{selected.payment_instructions}</p>}
        </div>
      )}

      <form onSubmit={submit} className="mt-5 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium">Your name
            <input name="name" required maxLength={160} autoComplete="name" className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="Full name" />
          </label>
          <label className="block text-xs font-medium">Email address <span className="font-normal text-muted-foreground">(optional)</span>
            <input name="email" type="email" maxLength={200} autoComplete="email" className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="For a thank-you message" />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium">Amount sent ({currency})
            <input name="amount" type="number" min="0.01" step="0.01" required className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="Amount transferred" />
          </label>
          <label className="block text-xs font-medium">Transaction reference
            <input name="transactionReference" required maxLength={160} className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm" placeholder="Bank transfer reference" />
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
        <p className="text-[11px] leading-relaxed text-muted-foreground">A receipt can help with verification, but it is optional. Your contribution remains pending until the receiving account is checked and the transfer is verified.</p>
      </form>
    </div>
  );
}
