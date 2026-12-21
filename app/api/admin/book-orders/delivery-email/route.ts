import { createHash, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireCsrf, getClientIp } from '@/lib/api-guard';
import { auditLog } from '@/lib/auth';
import { getSession } from '@/lib/session';
import { getDatabase } from '@/lib/db';
import { isBookCommerceEnabled } from '@/lib/book-commerce-config';
import { escapeEmailHtml, isEmailDeliveryConfigured, sendTransactionalEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

const DEFAULT_TEMPLATE = {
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

type Template = typeof DEFAULT_TEMPLATE;

function interpolate(value: string, variables: Record<string, string>): string {
  return value.replace(/{{\s*([a-z_]+)\s*}}/gi, (_match, key: string) => variables[key] ?? '');
}

function paragraph(value: string): string {
  return escapeEmailHtml(value).replace(/\n/g, '<br/>');
}

export async function POST(request: NextRequest) {
  if (!isBookCommerceEnabled()) return NextResponse.json({ message: 'Secure book delivery is not enabled until private storage is configured.' }, { status: 503 });
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  let body: { orderId?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 });
  }
  if (!body.orderId || body.orderId.length > 80) {
    return NextResponse.json({ message: 'A valid order is required.' }, { status: 422 });
  }

  const db = await getDatabase();
  try {
    const order = await db.prepare(`
      SELECT o.id, o.reference, o.book_title, o.order_type, o.customer_name,
        o.customer_email, o.status, o.currency, o.amount_minor, o.payment_method,
        o.payment_reference, o.confirmed_at, p.soft_copy_pdf_url
      FROM book_orders o INNER JOIN posts p ON p.id = o.book_id
      WHERE o.id = ? LIMIT 1
    `).get(body.orderId) as {
      id: string; reference: string; book_title: string; order_type: string;
      customer_name: string; customer_email: string; status: string; currency: string; amount_minor: number;
      payment_method: string | null; payment_reference: string | null; confirmed_at: string | null; soft_copy_pdf_url: string | null;
    } | undefined;

    if (!order) return NextResponse.json({ message: 'Book order not found.' }, { status: 404 });
    if (order.order_type !== 'digital' || !['paid', 'fulfilled'].includes(order.status)) {
      return NextResponse.json({ message: 'Only confirmed digital orders can receive a full-book delivery email.' }, { status: 409 });
    }
    if (!order.customer_email) return NextResponse.json({ message: 'This customer has no email address.' }, { status: 422 });
    if (!order.soft_copy_pdf_url || !/^books\/[0-9a-f-]{36}\.pdf$/i.test(order.soft_copy_pdf_url)) {
      return NextResponse.json({ message: 'The private book PDF is not configured for this title.' }, { status: 409 });
    }

    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    // No fixed expiry: the customer can return to the same email link.
    // An administrator can revoke access by issuing a replacement link or changing the order status.
    await db.prepare(`
      UPDATE book_orders SET download_token_hash = ?, download_token_expires_at = NULL, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND status IN ('paid', 'fulfilled') AND order_type = 'digital'
    `).run(tokenHash, order.id);

    const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://mesca-cl-website.vercel.app').replace(/\/$/, '');
    const accessUrl = baseUrl + '/books/access/' + token;
    const downloadUrl = baseUrl + '/api/books/access/' + token + '?download=1';
    const recipientName = order.customer_name?.trim() || 'there';
    const variables = {
      customer_name: recipientName,
      book_title: order.book_title,
      order_reference: order.reference,
      order_amount: (() => { try { return new Intl.NumberFormat('en', { style: 'currency', currency: order.currency }).format(Number(order.amount_minor) / 100); } catch { return (Number(order.amount_minor) / 100).toFixed(2) + ' ' + order.currency; } })(),
      payment_method: order.payment_method || 'Bank transfer',
      site_name: 'Mesca CL',
    };

    let template: Template = { ...DEFAULT_TEMPLATE };
    const saved = await db.prepare("SELECT value FROM site_settings WHERE key = 'book_delivery_email_template' LIMIT 1").get() as { value: string | null } | undefined;
    if (saved?.value) {
      try {
        const parsed = JSON.parse(saved.value) as Record<string, unknown>;
        for (const key of Object.keys(DEFAULT_TEMPLATE) as Array<keyof Template>) {
          if (typeof parsed[key] === 'string') template[key] = String(parsed[key]).slice(0, key === 'signature' ? 500 : 1200);
        }
      } catch {
        console.warn('[admin:book-orders:delivery-email] invalid saved email template; using defaults');
      }
    }

    const subject = interpolate(template.subject, variables);
    const intro = interpolate(template.intro, variables);
    const confirmation = interpolate(template.confirmation, variables);
    const afterButton = interpolate(template.afterButton, variables);
    const closing = interpolate(template.closing, variables);
    const signature = interpolate(template.signature, variables);
    const heading = interpolate(template.heading, variables);
    const buttonLabel = interpolate(template.buttonLabel, variables);
    const preheader = interpolate(template.preheader, variables);

    const textMessage = [
      'Hello ' + recipientName + ',',
      '',
      heading,
      '',
      intro,
      '',
      confirmation,
      '',
      'YOUR ORDER',
      'Book: ' + order.book_title,
      'Order reference: ' + order.reference,
      'Amount paid: ' + variables.order_amount,
      'Payment method: ' + variables.payment_method,
      'Payment reference: ' + (order.payment_reference || 'Not provided'),
      'Payment status: Confirmed',
      'Confirmed at: ' + (order.confirmed_at || 'Confirmed by Mesca CL'),
      '',
      buttonLabel,
      accessUrl,
      '',
      'Download PDF: ' + downloadUrl,
      '',
      afterButton,
      '',
      closing,
      '',
      signature,
    ].join('\n');

    await auditLog((await getSession())?.userId ?? null, 'book_delivery_link_created', 'book_order',
      order.id, 'Created a permanent secure book access link for order ' + order.reference, getClientIp(request));

    if (isEmailDeliveryConfigured() && process.env.BOOK_EMAIL_SEND_AUTOMATICALLY === 'true') {
      const html = `
        <div style="margin:0;padding:32px 12px;background:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b">
          <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeEmailHtml(preheader)}</div>
          <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e4e4e7;border-radius:18px;overflow:hidden">
            <div style="padding:32px 28px 20px">
              <p style="margin:0 0 12px;color:#71717a;font-size:11px;letter-spacing:2px;text-transform:uppercase">MESCA CL · DIGITAL BOOKS</p>
              <h1 style="margin:0 0 18px;font-size:28px;line-height:1.2;color:#18181b">${paragraph(heading)}</h1>
              <p style="font-size:15px;line-height:1.7">Hello ${escapeEmailHtml(recipientName)},</p>
              <p style="font-size:15px;line-height:1.7">${paragraph(intro)}</p>
              <p style="font-size:15px;line-height:1.7">${paragraph(confirmation)}</p>
              <div style="margin:24px 0;padding:18px;border:1px solid #e4e4e7;border-radius:12px;background:#fafafa">
                <p style="margin:0 0 12px;font-size:11px;letter-spacing:1.5px;color:#71717a;text-transform:uppercase">Your confirmed order</p>
                <p style="margin:7px 0;font-size:14px"><strong>Book:</strong> ${escapeEmailHtml(order.book_title)}</p>
                <p style="margin:7px 0;font-size:14px"><strong>Order reference:</strong> ${escapeEmailHtml(order.reference)}</p>
                <p style="margin:7px 0;font-size:14px"><strong>Amount paid:</strong> ${escapeEmailHtml(variables.order_amount)}</p>
                <p style="margin:7px 0;font-size:14px"><strong>Payment method:</strong> ${escapeEmailHtml(variables.payment_method)}</p>
                <p style="margin:7px 0;font-size:14px"><strong>Payment reference:</strong> ${escapeEmailHtml(order.payment_reference || 'Not provided')}</p>
                <p style="margin:7px 0;font-size:14px"><strong>Payment status:</strong> Confirmed</p>
                <p style="margin:7px 0;font-size:14px"><strong>Confirmed:</strong> ${escapeEmailHtml(order.confirmed_at || 'Confirmed by Mesca CL')}</p>
              </div>
              <div style="margin:28px 0;text-align:center">
                <a href="${escapeEmailHtml(accessUrl)}" style="display:inline-block;padding:15px 24px;border-radius:999px;background:#18181b;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700">${escapeEmailHtml(buttonLabel)}</a>
              </div>
              <p style="font-size:14px;line-height:1.7">${paragraph(afterButton)}</p>
              <p style="margin:20px 0 8px;font-size:14px"><a href="${escapeEmailHtml(downloadUrl)}" style="color:#18181b;font-weight:700">Download the complete PDF</a></p>
              <p style="font-size:14px;line-height:1.7">${paragraph(closing)}</p>
              <p style="font-size:14px;line-height:1.7;white-space:pre-line">${paragraph(signature)}</p>
            </div>
            <div style="padding:16px 28px;background:#fafafa;border-top:1px solid #e4e4e7;color:#71717a;font-size:11px">This secure link is assigned to your confirmed order. Please keep this email for future access.</div>
          </div>
        </div>`;

      await sendTransactionalEmail({
        to: order.customer_email,
        subject,
        html,
        text: textMessage,
        replyTo: process.env.CONTACT_EMAIL?.trim() || undefined,
      });
      await auditLog((await getSession())?.userId ?? null, 'book_delivery_email_sent', 'book_order',
        order.id, 'Sent book delivery email for order ' + order.reference, getClientIp(request));
      return NextResponse.json({ sent: true, message: 'The personalized book delivery email was sent successfully.' });
    }

    // Until the Resend API key and verified sender are configured, prepare a Gmail draft
    // with the same customized content instead of pretending an email was sent.
    const params = new URLSearchParams({ view: 'cm', fs: '1', to: order.customer_email, su: subject, body: textMessage });
    return NextResponse.json({
      sent: false,
      emailConfigured: false,
      message: 'Email delivery is not connected yet. A customized Gmail draft has been prepared for review and manual sending.',
      draftUrl: 'mailto:' + encodeURIComponent(order.customer_email) + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(textMessage),
      expiresAt: null,
    });
  } catch (error) {
    console.error('[admin:book-orders:delivery-email] failed', error);
    return NextResponse.json({ message: 'Could not prepare the book delivery email.' }, { status: 500 });
  } finally { db.close(); }
}
