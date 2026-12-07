'use client';

import { useCallback, useEffect, useState } from 'react';

type Currency = 'NGN' | 'USD' | 'GBP' | 'EUR';
interface PaymentMethod {
  id: string;
  currency: Currency;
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
  is_enabled: number;
}
interface Contribution {
  id: string;
  campaign_title: string;
  supporter_name: string;
  supporter_email: string | null;
  currency: Currency;
  amount: number | string;
  transaction_reference: string;
  receipt_filename: string;
  status: 'pending' | 'confirmed' | 'rejected';
  review_note: string | null;
  submitted_at: string;
}

type MethodForm = Omit<PaymentMethod, 'id' | 'is_enabled'> & { is_enabled: boolean };
const EMPTY_FORM: MethodForm = {
  currency: 'NGN', account_holder: '', account_number: '', account_type: '', bank_name: '',
  ach_routing_number: '', wire_routing_number: '', sort_code: '', iban: '', swift_bic: '',
  bank_address: '', payment_instructions: '', is_enabled: false,
};
const METHOD_FIELDS: Array<{ key: keyof MethodForm; label: string; wide?: boolean }> = [
  { key: 'account_holder', label: 'Account holder' },
  { key: 'account_number', label: 'Account number' },
  { key: 'account_type', label: 'Account type' },
  { key: 'bank_name', label: 'Bank name' },
  { key: 'ach_routing_number', label: 'ACH routing number' },
  { key: 'wire_routing_number', label: 'Wire routing number' },
  { key: 'sort_code', label: 'Sort code' },
  { key: 'iban', label: 'IBAN' },
  { key: 'swift_bic', label: 'SWIFT / BIC' },
  { key: 'bank_address', label: 'Bank address', wide: true },
  { key: 'payment_instructions', label: 'Transfer instructions', wide: true },
];

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { Accept: 'application/json', ...(init?.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...init?.headers } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload?.message ?? `Request failed (${response.status}).`);
  return payload as T;
}

function formatAmount(amount: number | string, currency: string) {
  const numericAmount = Number(amount);
  try { return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 2 }).format(numericAmount); }
  catch { return String(amount) + ' ' + currency; }
}


function gmailDraftUrl(item: Contribution) {
  const recipient = item.supporter_email ?? '';
  const name = item.supporter_name && item.supporter_name !== 'Anonymous' ? item.supporter_name : 'there';
  const submittedAt = new Date(item.submitted_at.replace(' ', 'T') + 'Z').toLocaleString('en-NG', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Africa/Lagos' });
  const subject = 'Thank you for supporting Mesca CL';
  const body = [
    'Hello ' + name + ',',
    '',
    'Thank you so much for supporting my journey. I genuinely appreciate your generosity and the time you took to make this contribution.',
    '',
    'I have reviewed and confirmed your payment of ' + formatAmount(item.amount, item.currency) + ' towards ' + item.campaign_title + '.',
    '',
    'Your submission reference ID is: ' + item.id,
    'Submitted: ' + submittedAt + ' (WAT)',
    '',
    'Your support helps me keep learning, building, and bringing meaningful ideas to life. I do not take it for granted.',
    '',
    'With sincere appreciation,',
    'Mesca CL'
  ].join('\n');
  const params = new URLSearchParams({ view: 'cm', fs: '1', to: recipient, su: subject, body: body });
  return 'https://mail.google.com/mail/?' + params.toString();
}

export function SupportManagement() {
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [form, setForm] = useState<MethodForm>({ ...EMPTY_FORM });
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [reviewing, setReviewing] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [methodResult, contributionResult] = await Promise.all([
        api<{ data: PaymentMethod[] }>('/api/admin/support-payment-methods'),
        api<{ data: Contribution[] }>('/api/admin/support-contributions'),
      ]);
      setMethods(methodResult.data ?? []);
      setContributions(contributionResult.data ?? []);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load support records.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function editMethod(method: PaymentMethod) {
    setForm({ ...EMPTY_FORM, ...method, is_enabled: Number(method.is_enabled) === 1 });
    setEditing(true);
    setNotice('');
    setError('');
  }

  async function saveMethod(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setNotice(''); setError('');
    try {
      await api('/api/admin/support-payment-methods', { method: 'POST', body: JSON.stringify(form) });
      setNotice(`${form.currency} payment details saved.`);
      setForm({ ...EMPTY_FORM, currency: form.currency });
      setEditing(false);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save payment details.'); }
    finally { setSaving(false); }
  }

  async function deleteMethod(currency: Currency) {
    if (!window.confirm(`Delete ${currency} payment details? This will hide that payment option from the public Support page.`)) return;
    setError(''); setNotice('');
    try {
      await api(`/api/admin/support-payment-methods?currency=${currency}`, { method: 'DELETE' });
      setNotice(`${currency} payment details deleted.`);
      if (form.currency === currency) { setForm({ ...EMPTY_FORM }); setEditing(false); }
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not delete payment details.'); }
  }

  async function reviewContribution(id: string, status: 'confirmed' | 'rejected') {
    const note = status === 'rejected' ? window.prompt('Optional reason for rejecting this submission:') ?? '' : '';
    if (status === 'confirmed' && !window.confirm('Have you independently verified that the funds arrived in the receiving bank account and are available?')) return;
    setReviewing(id); setError(''); setNotice('');
    try {
      await api('/api/admin/support-contributions', { method: 'PUT', body: JSON.stringify({ id, status, reviewNote: note }) });
      setNotice(status === 'confirmed' ? 'Contribution confirmed. It can now count towards verified support.' : 'Submission rejected.');
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update contribution.'); }
    finally { setReviewing(null); }
  }

  async function removeTestSubmission(item: Contribution) {
    const confirmed = window.confirm(
      'Permanently remove this test submission?\\n\\n' +
      item.supporter_name + ' — ' + formatAmount(item.amount, item.currency) +
      '\\n' + item.id +
      '\\n\\nThis cannot be undone. Only proceed because you confirmed this is your test entry.'
    );
    if (!confirmed) return;
    setReviewing(item.id); setError(''); setNotice('');
    try {
      await api('/api/admin/support-contributions', {
        method: 'DELETE',
        body: JSON.stringify({ id: item.id, confirm: 'REMOVE_TEST_SUBMISSION' }),
      });
      setNotice('Test submission removed. The support system remains active.');
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not remove test submission.'); }
    finally { setReviewing(null); }
  }

  const pendingCount = contributions.filter((item) => item.status === 'pending').length;
  const confirmedCount = contributions.filter((item) => item.status === 'confirmed').length;

  return (
    <div className="mt-10 space-y-10">
      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="font-display text-xl font-semibold">International payment details</h2><p className="mt-1 text-sm text-muted-foreground">Only enabled currencies appear on the public Support page. Leave irrelevant bank fields blank.</p></div>
          <button type="button" onClick={() => { setForm({ ...EMPTY_FORM }); setEditing(true); }} className="rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground">Add payment method</button>
        </div>

        {notice && <p role="status" className="mb-4 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">{notice}</p>}
        {error && <p role="alert" className="mb-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}

        {editing && (
          <form onSubmit={saveMethod} className="mb-6 rounded-xl border border-primary/30 bg-muted/20 p-4">
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <label className="grid gap-1 text-xs font-medium">Currency
                <select value={form.currency} onChange={(event) => setForm((prev) => ({ ...prev, currency: event.target.value as Currency }))} className="h-10 rounded-md border border-input bg-background px-3 text-sm">
                  {(['NGN','USD','GBP','EUR'] as Currency[]).map((currency) => <option key={currency} value={currency}>{currency}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-2 pb-2 text-sm"><input type="checkbox" checked={form.is_enabled} onChange={(event) => setForm((prev) => ({ ...prev, is_enabled: event.target.checked }))} /> Show this currency publicly</label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {METHOD_FIELDS.map((field) => <label key={field.key} className={`grid gap-1 text-xs font-medium ${field.wide ? 'sm:col-span-2' : ''}`}>{field.label}
                {field.key === 'payment_instructions' || field.key === 'bank_address' ?
                  <textarea rows={field.key === 'payment_instructions' ? 3 : 2} value={String(form[field.key] ?? '')} onChange={(event) => setForm((prev) => ({ ...prev, [field.key]: event.target.value }))} className="rounded-md border border-input bg-background px-3 py-2 text-sm font-normal" /> :
                  <input value={String(form[field.key] ?? '')} onChange={(event) => setForm((prev) => ({ ...prev, [field.key]: event.target.value }))} className="h-10 rounded-md border border-input bg-background px-3 text-sm font-normal" />}
              </label>)}
            </div>
            <div className="mt-4 flex flex-wrap gap-2"><button disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60">{saving ? 'Saving…' : 'Save payment details'}</button><button type="button" onClick={() => { setEditing(false); setForm({ ...EMPTY_FORM }); }} className="rounded-lg border border-border px-4 py-2 text-sm">Cancel</button></div>
          </form>
        )}

        {loading ? <p className="text-sm text-muted-foreground">Loading payment methods…</p> : methods.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {methods.map((method) => <div key={method.id} className="rounded-xl border border-border p-4">
              <div className="flex items-center justify-between gap-3"><div><p className="font-display text-lg font-semibold">{method.currency}</p><p className="text-xs text-muted-foreground">{method.bank_name || 'Bank details not complete'}</p></div><span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${Number(method.is_enabled) === 1 ? 'bg-emerald-500/10 text-emerald-700' : 'bg-muted text-muted-foreground'}`}>{Number(method.is_enabled) === 1 ? 'Public' : 'Hidden'}</span></div>
              <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => editMethod(method)} className="rounded-md border border-border px-3 py-1.5 text-xs font-medium">Edit</button><button type="button" onClick={() => void deleteMethod(method.currency)} className="rounded-md border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive">Delete</button></div>
            </div>)}
          </div>
        ) : <p className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">No bank payment methods configured yet. Add your NGN, USD, GBP and EUR details here. Nothing is shown publicly until you enable it.</p>}
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-xl font-semibold">Payment confirmations</h2><p className="mt-1 text-sm text-muted-foreground">Review receipts privately. A submitted receipt never counts as received money.</p></div><div className="flex gap-3 text-xs"><span><strong>{pendingCount}</strong> pending</span><span><strong>{confirmedCount}</strong> confirmed</span></div></div>
        {loading ? <p className="text-sm text-muted-foreground">Loading contributions…</p> : contributions.length ? (
          <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead><tr className="border-b border-border text-left text-xs text-muted-foreground"><th className="py-3 pr-3">Supporter</th><th className="py-3 pr-3">Campaign</th><th className="py-3 pr-3">Amount</th><th className="py-3 pr-3">Submission ID</th><th className="py-3 pr-3">Bank reference</th><th className="py-3 pr-3">Receipt</th><th className="py-3 pr-3">Status</th><th className="py-3">Review</th><th className="py-3">Test cleanup</th></tr></thead><tbody>
            {contributions.map((item) => <tr key={item.id} className="border-b border-border/70 align-top"><td className="py-3 pr-3"><p className="font-medium">{item.supporter_name}</p>{item.supporter_email && <p className="text-xs text-muted-foreground">{item.supporter_email}</p>}<p className="mt-1 text-[11px] text-muted-foreground">{new Date(`${item.submitted_at.replace(' ', 'T')}Z`).toLocaleString()}</p></td><td className="py-3 pr-3">{item.campaign_title}</td><td className="py-3 pr-3 font-medium tabular-nums">{formatAmount(item.amount, item.currency)}</td><td className="max-w-40 break-all py-3 pr-3 font-mono text-[11px]">{item.id}</td><td className="max-w-40 break-all py-3 pr-3 text-xs">{item.transaction_reference.startsWith('NOT-PROVIDED-') ? <span className="text-muted-foreground">Not provided</span> : item.transaction_reference}</td><td className="py-3 pr-3">{item.receipt_filename ? <><a href={`/api/admin/support-contributions/${item.id}/receipt`} target="_blank" rel="noreferrer" className="text-primary underline">View receipt</a><p className="mt-1 max-w-36 truncate text-[11px] text-muted-foreground">{item.receipt_filename}</p></> : <span className="text-xs text-muted-foreground">Not provided</span>}</td><td className="py-3 pr-3"><span className={`rounded-full px-2 py-1 text-[11px] ${item.status === 'confirmed' ? 'bg-emerald-500/10 text-emerald-700' : item.status === 'rejected' ? 'bg-destructive/10 text-destructive' : 'bg-amber-500/10 text-amber-700'}`}>{item.status}</span>{item.review_note && <p className="mt-2 max-w-48 whitespace-pre-wrap text-xs text-muted-foreground">Reason: {item.review_note}</p>}</td><td className="py-3">{item.status === 'pending' ? <div className="flex flex-col gap-2"><button disabled={reviewing === item.id} onClick={() => void reviewContribution(item.id, 'confirmed')} className="rounded-md bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-50">Confirm received</button><button disabled={reviewing === item.id} onClick={() => void reviewContribution(item.id, 'rejected')} className="rounded-md border border-destructive/30 px-2.5 py-1.5 text-xs text-destructive disabled:opacity-50">Reject</button></div> : item.status === 'confirmed' ? (item.supporter_email ? <a href={gmailDraftUrl(item)} target="_blank" rel="noreferrer" className="inline-flex rounded-md bg-primary px-2.5 py-1.5 text-xs font-semibold text-primary-foreground">Prepare thank-you email</a> : <span className="text-xs text-muted-foreground">No email address provided</span>) : <span className="text-xs text-muted-foreground">Rejected</span>}</td><td className="py-3"><button type="button" disabled={reviewing === item.id} onClick={() => void removeTestSubmission(item)} className="rounded-md border border-destructive/30 px-2.5 py-1.5 text-xs text-destructive disabled:opacity-50">{reviewing === item.id ? 'Working…' : 'Remove test'}</button></td></tr>)}
          </tbody></table></div>
        ) : <p className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">No payment confirmations have been submitted yet.</p>}
      </section>
    </div>
  );
}
