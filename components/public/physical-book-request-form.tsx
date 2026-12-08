'use client';

import { useState } from 'react';

interface Props { bookId: string; bookTitle: string }

export function PhysicalBookRequestForm({ bookId, bookTitle }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    form.set('bookId', bookId);
    try {
      const response = await fetch('/api/book-requests', { method: 'POST', body: form });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'We could not submit your request.');
      setReference(payload.reference);
      formElement.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not submit your request.');
    } finally {
      setBusy(false);
    }
  }

  if (reference) {
    return (
      <section className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6 sm:p-8" role="status">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700">Request received</p>
        <h2 className="mt-3 font-display text-2xl font-semibold">Thank you. We have your details.</h2>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">Your request for <strong>{bookTitle}</strong> has been saved. We will contact you to confirm availability, pricing and delivery before asking you to make payment.</p>
        <div className="mt-5 rounded-xl bg-background p-4">
          <p className="text-xs text-muted-foreground">Your request reference</p>
          <p className="mt-1 font-mono text-lg font-semibold">{reference}</p>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">Keep this reference in case you need to follow up with Mesca CL.</p>
      </section>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      <section className="rounded-2xl border border-border bg-card p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Selected book</p>
        <h2 className="mt-2 font-display text-xl font-semibold">{bookTitle}</h2>
        <p className="mt-2 text-xs text-muted-foreground">Hard copy · price and delivery quote to be confirmed</p>
      </section>
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Your contact details</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium">Full name<input name="name" required minLength={2} maxLength={160} autoComplete="name" className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="Your full name"/></label>
          <label className="text-xs font-medium">Email address<input name="email" type="email" required maxLength={200} autoComplete="email" className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="you@example.com"/></label>
          <label className="text-xs font-medium">Phone number<input name="phone" type="tel" required minLength={6} maxLength={40} autoComplete="tel" className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="+234..."/></label>
          <label className="text-xs font-medium">WhatsApp number <span className="font-normal text-muted-foreground">(if different)</span><input name="whatsapp" type="tel" maxLength={40} className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="+234..."/></label>
          <label className="text-xs font-medium sm:col-span-2">Country<input name="country" required defaultValue="Nigeria" maxLength={100} autoComplete="country-name" className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"/></label>
        </div>
      </section>
      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Delivery details</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium">State / region<input name="state" required maxLength={100} autoComplete="address-level1" className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="e.g. Rivers State"/></label>
          <label className="text-xs font-medium">City / town<input name="city" required maxLength={100} autoComplete="address-level2" className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="e.g. Port Harcourt"/></label>
          <label className="text-xs font-medium sm:col-span-2">Street address / delivery location<textarea name="address" required minLength={5} maxLength={500} autoComplete="street-address" rows={3} className="mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" placeholder="House number, street, estate or a clear delivery landmark"/></label>
          <label className="text-xs font-medium">Quantity<input name="quantity" type="number" required min={1} max={20} defaultValue={1} className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"/></label>
          <label className="text-xs font-medium">Delivery notes <span className="font-normal text-muted-foreground">(optional)</span><input name="deliveryNotes" maxLength={300} className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm" placeholder="Nearby landmark or helpful directions"/></label>
        </div>
      </section>
      <label className="hidden" aria-hidden="true">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off"/></label>
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      <button type="submit" disabled={busy} className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Submitting your request…' : 'Submit hard-copy request'}</button>
      <p className="text-center text-xs leading-5 text-muted-foreground">Your details are used only to respond to this request and arrange delivery if you proceed.</p>
    </form>
  );
}
