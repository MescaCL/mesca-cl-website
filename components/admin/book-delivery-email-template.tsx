'use client';

import { useEffect, useState } from 'react';

type EmailTemplate = {
  subject: string;
  preheader: string;
  heading: string;
  intro: string;
  confirmation: string;
  buttonLabel: string;
  afterButton: string;
  closing: string;
  signature: string;
};

const DEFAULTS: EmailTemplate = {
  subject: 'Your complete copy of {{book_title}} is ready — {{order_reference}}',
  preheader: 'Your payment has been confirmed. Your complete digital book is ready.',
  heading: 'Your book is ready.',
  intro: 'Thank you for choosing to go beyond the preview. Your payment has been reviewed and confirmed, and your complete digital copy is now available.',
  confirmation: 'Your order is confirmed. You can read the complete book online or download a copy to your device.',
  buttonLabel: 'Read your complete book',
  afterButton: 'Keep this email somewhere safe. You can return to the same secure link whenever you want. If you have trouble opening your book, reply to this email.',
  closing: 'Thank you again for your purchase and for supporting my work. I hope you find something valuable in these pages.',
  signature: 'With appreciation,\nMesca CL',
};

const FIELDS: Array<{ key: keyof EmailTemplate; label: string; help: string; multiline?: boolean }> = [
  { key: 'subject', label: 'Email subject', help: 'Shown in the customer’s inbox. Supports {{book_title}} and {{order_reference}}.' },
  { key: 'preheader', label: 'Inbox preview text', help: 'Short preview shown beside the subject in many email apps.' },
  { key: 'heading', label: 'Main heading', help: 'The large title at the top of the email.' },
  { key: 'intro', label: 'Introduction', help: 'Your opening message to the customer.', multiline: true },
  { key: 'confirmation', label: 'Payment confirmation message', help: 'This appears alongside the confirmed order details.', multiline: true },
  { key: 'buttonLabel', label: 'Reading button text', help: 'The main call-to-action button.', },
  { key: 'afterButton', label: 'Message below the button', help: 'Explain how to return to the book and get help.', multiline: true },
  { key: 'closing', label: 'Closing message', help: 'Your final note to the customer.', multiline: true },
  { key: 'signature', label: 'Signature', help: 'Use a new line for each signature line.', multiline: true },
];

export function BookDeliveryEmailTemplate() {
  const [template, setTemplate] = useState<EmailTemplate>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/admin/book-orders', { cache: 'no-store' })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || 'Could not load email template.');
        if (active && payload.emailTemplate) setTemplate({ ...DEFAULTS, ...payload.emailTemplate });
      })
      .catch(err => { if (active) setError(err instanceof Error ? err.message : 'Could not load email template.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function update(key: keyof EmailTemplate, value: string) {
    setTemplate(current => ({ ...current, [key]: value }));
  }

  async function save() {
    setSaving(true); setNotice(''); setError('');
    try {
      const response = await fetch('/api/admin/book-orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save_email_template', emailTemplate: template }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'Could not save email template.');
      setTemplate({ ...DEFAULTS, ...payload.emailTemplate });
      setNotice('Your book delivery email template has been saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save email template.');
    } finally { setSaving(false); }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Customer communication</p>
          <h2 className="mt-1 font-display text-xl font-semibold">Book delivery email</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">Customize the message customers receive after you confirm their payment. The order summary, secure reading link and download link are inserted automatically.</p>
        </div>
        <button type="button" onClick={() => setTemplate(DEFAULTS)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold">Restore defaults</button>
      </div>
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        {FIELDS.map(field => (
          <label key={field.key} className={`block text-xs font-semibold ${field.multiline ? 'md:col-span-2' : ''}`}>
            {field.label}
            {field.multiline ? (
              <textarea value={template[field.key]} onChange={event => update(field.key, event.target.value)} rows={3} maxLength={field.key === 'signature' ? 500 : 1200} className="mt-1.5 w-full rounded-lg border border-input bg-background px-3 py-2.5 text-sm font-normal leading-6" />
            ) : (
              <input value={template[field.key]} onChange={event => update(field.key, event.target.value)} maxLength={field.key === 'subject' ? 180 : field.key === 'preheader' ? 240 : field.key === 'buttonLabel' ? 80 : 160} className="mt-1.5 h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal" />
            )}
            <span className="mt-1 block text-[11px] font-normal leading-5 text-muted-foreground">{field.help}</span>
          </label>
        ))}
      </div>
      <div className="mt-4 rounded-xl border border-border bg-muted/30 p-3">
        <p className="text-xs font-semibold">Available placeholders</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground"><code>{'{{customer_name}}'}</code> · <code>{'{{book_title}}'}</code> · <code>{'{{order_reference}}'}</code> · <code>{'{{site_name}}'}</code></p>
        <p className="mt-1 text-[11px] text-muted-foreground">The order details and secure links are always added automatically. Customers only receive this email after an administrator confirms payment.</p>
      </div>
      {notice && <p role="status" className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">{notice}</p>}
      {error && <p role="alert" className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      <div className="mt-5 flex justify-end">
        <button type="button" onClick={() => void save()} disabled={loading || saving} className="rounded-full bg-primary px-6 py-3 text-xs font-semibold text-primary-foreground disabled:opacity-50">{saving ? 'Saving template…' : 'Save email template'}</button>
      </div>
    </section>
  );
}
