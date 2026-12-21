'use client';

import { useCallback, useEffect, useState } from 'react';
import { BookDeliveryEmailTemplate } from '@/components/admin/book-delivery-email-template';

type Order = {
  id: string; reference: string; book_title: string; order_type: 'digital' | 'physical';
  customer_name: string; customer_email: string; customer_phone: string | null;
  customer_whatsapp: string | null; customer_country: string | null; delivery_address: string | null;
  quantity: number; currency: string; amount_minor: number; base_amount_ngn: number;
  payment_method: string | null; payment_reference: string | null; receipt_url: string | null; has_receipt: number;
  status: string; admin_note: string | null; created_at: string;
};

function amount(order: Order) {
  if (order.order_type === 'physical') return 'Price and delivery to be confirmed';
  try { return new Intl.NumberFormat('en', { style: 'currency', currency: order.currency }).format(order.amount_minor / 100); }
  catch { return (order.amount_minor / 100).toFixed(2) + ' ' + order.currency; }
}

function whatsappDraft(order: Order) {
  const rawNumber = (order.customer_whatsapp || order.customer_phone || '').trim();
  const digits = rawNumber.replace(/\D/g, '');
  const number = rawNumber.startsWith('+') ? digits : order.customer_country?.toLowerCase().includes('nigeria') && digits.startsWith('0') ? '234' + digits.slice(1) : digits;
  if (!number) return '';
  const message = [
    `Hello ${order.customer_name},`,
    '',
    `Thank you for requesting a hard copy of “${order.book_title}” from Mesca CL.`,
    `Your request reference is ${order.reference}.`,
    '',
    'I am following up to confirm availability, quantity, delivery location, the book price and delivery cost. I will share the complete total and payment instructions with you before you make any payment.',
    '',
    'Thank you,',
    'Mesca CL',
  ].join('\n');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function emailDraft(order: Order) {
  const subject = `Your Mesca CL hard-copy book request — ${order.reference}`;
  const body = [
    `Hello ${order.customer_name},`,
    '',
    `Thank you for requesting a hard copy of “${order.book_title}” from Mesca CL.`,
    `Your request reference is ${order.reference}.`,
    '',
    'I am following up to confirm availability, quantity, delivery location, the book price and delivery cost. I will share the complete total and payment instructions with you before you make any payment.',
    '',
    'Thank you,',
    'Mesca CL',
  ].join('\n');
  return `mailto:${order.customer_email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export default function BookOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [emailBusy, setEmailBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/admin/book-orders', { cache: 'no-store' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'Could not load orders.');
      setOrders(payload.data ?? []);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load orders.'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function update(order: Order, status: 'under_review' | 'paid' | 'rejected' | 'fulfilled') {
    if (status === 'paid' && !window.confirm('Have you independently confirmed that the funds arrived in the receiving account? A receipt alone is not proof of payment.')) return;
    if (status === 'fulfilled' && !window.confirm('Has the complete digital book been securely delivered or the physical order dispatched?')) return;
    setBusy(order.id); setError(''); setNotice('');
    try {
      const response = await fetch('/api/admin/book-orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: order.id, status }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'Could not update order.');
      setNotice('Order ' + order.reference + ' updated to ' + status + '.');
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not update order.'); }
    finally { setBusy(null); }
  }

  async function prepareDeliveryEmail(order: Order) {
    const draftWindow = window.open('about:blank', '_blank');
    setEmailBusy(order.id); setError(''); setNotice('');
    try {
      const response = await fetch('/api/admin/book-orders/delivery-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'Could not prepare delivery email.');
      if (payload.sent) {
        draftWindow?.close();
        setNotice('Delivery email sent successfully. The customer’s secure book link remains available until you revoke or replace it.');
      } else if (payload.draftUrl) {
        if (draftWindow) draftWindow.location.href = payload.draftUrl;
        else window.location.href = payload.draftUrl;
        setNotice(payload.message || 'Email draft prepared. Review it in Gmail and send it to the customer.');
      } else {
        draftWindow?.close();
        throw new Error(payload.message || 'The delivery email could not be sent.');
      }
    } catch (err) {
      draftWindow?.close();
      setError(err instanceof Error ? err.message : 'Could not prepare delivery email.');
    } finally { setEmailBusy(null); }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Commerce</p>
        <h1 className="mt-1 font-display text-3xl font-semibold">Book orders & requests</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Review digital purchases and physical-copy requests. For hard copies, contact the customer to confirm availability, price and delivery before collecting payment.</p>
      </header>
      <BookDeliveryEmailTemplate />
      {notice && <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">{notice}</p>}
      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
      {loading ? <p className="text-sm text-muted-foreground">Loading orders…</p> :
        orders.length === 0 ? <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No book orders or requests have been submitted yet.</div> :
        <div className="space-y-4">{orders.map(order => (
          <article key={order.id} className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{order.reference}</p><h2 className="mt-1 text-lg font-semibold">{order.book_title}</h2><p className="text-sm text-muted-foreground">{order.order_type === 'digital' ? 'Digital copy' : 'Physical copy'} · Qty {order.quantity} · {amount(order)}</p></div>
              <span className="rounded-full border border-border px-3 py-1 text-xs font-medium">{order.status.replace('_', ' ')}</span>
            </div>
            <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div><p className="font-medium">{order.customer_name}</p><a className="text-primary underline" href={'mailto:' + order.customer_email}>{order.customer_email}</a><p className="text-muted-foreground">{[order.customer_phone, order.customer_whatsapp, order.customer_country].filter(Boolean).join(' · ')}</p></div>
              <div><p><span className="text-muted-foreground">Payment:</span> {order.payment_method || (order.order_type === 'physical' ? 'Not collected — quote first' : 'Not specified')}</p><p><span className="text-muted-foreground">Reference:</span> {order.payment_reference || 'Not provided'}</p><p><span className="text-muted-foreground">Submitted:</span> {new Date(order.created_at).toLocaleString()}</p></div>
            </div>
            {order.delivery_address && <p className="mt-3 whitespace-pre-line text-sm"><span className="text-muted-foreground">Delivery address:</span> {order.delivery_address}</p>}
            {(order.has_receipt || order.receipt_url) && <p className="mt-3 text-sm"><a className="font-medium text-primary underline" href={order.has_receipt ? '/api/admin/book-orders/' + order.id + '/receipt' : order.receipt_url || '#'} target="_blank" rel="noreferrer">Open submitted receipt</a></p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {order.order_type === 'physical' && order.status !== 'rejected' && order.status !== 'cancelled' && <>
                {whatsappDraft(order) && <a href={whatsappDraft(order)} target="_blank" rel="noreferrer" className="rounded-lg border border-border px-3 py-2 text-xs font-semibold">Open WhatsApp draft</a>}
                <a href={emailDraft(order)} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold">Open email draft</a>
              </>}
              {['pending','under_review'].includes(order.status) && <><button disabled={busy === order.id} onClick={() => void update(order, 'under_review')} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">Mark under review</button><button disabled={busy === order.id} onClick={() => void update(order, 'paid')} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">Confirm payment received</button><button disabled={busy === order.id} onClick={() => void update(order, 'rejected')} className="rounded-lg border border-destructive/40 px-3 py-2 text-xs font-semibold text-destructive">Reject</button></>}
              {order.status === 'paid' && <>{order.order_type === 'digital' && <button disabled={emailBusy === order.id} onClick={() => void prepareDeliveryEmail(order)} className="rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50">{emailBusy === order.id ? 'Preparing email…' : 'Look up email & prepare message'}</button>}<button disabled={busy === order.id} onClick={() => void update(order, 'fulfilled')} className="rounded-lg border border-border px-3 py-2 text-xs font-semibold disabled:opacity-50">{order.order_type === 'digital' ? 'Mark fulfilled' : 'Mark dispatched / fulfilled'}</button></>}
            </div>
          </article>
        ))}</div>}
    </div>
  );
}
