import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { requireCsrf, getClientIp } from '@/lib/api-guard';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';
import { escapeEmailHtml, isEmailDeliveryConfigured, sendTransactionalEmail } from '@/lib/email';
import { getDatabase, generateId } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_RECEIPT_BYTES = 3 * 1024 * 1024;
const ALLOWED_RECEIPT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

function detectReceiptMime(bytes: Buffer): string | null {
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;

  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ message: 'Invalid form submission.' }, { status: 400 }); }

  // Honeypot field: quietly accept bot submissions without storing them.
  if (String(form.get('website') ?? '').trim()) {
    return NextResponse.json({ message: 'Your payment confirmation has been received for review.' }, { status: 201 });
  }

  const campaignId = String(form.get('campaignId') ?? '').trim();
  const supporterName = String(form.get('name') ?? '').trim();
  const supporterEmail = String(form.get('email') ?? '').trim().toLowerCase();
  const currency = String(form.get('currency') ?? '').trim().toUpperCase();
  const amountRaw = String(form.get('amount') ?? '').trim();
  const amount = Number(amountRaw);
  const transactionReference = String(form.get('transactionReference') ?? '').trim().toUpperCase();
  const receipt = form.get('receipt');

  if (!campaignId || supporterName.length < 2 || supporterName.length > 160) return NextResponse.json({ message: 'Please enter your name.' }, { status: 422 });
  if (supporterEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supporterEmail)) return NextResponse.json({ message: 'Please enter a valid email address.' }, { status: 422 });
  if (!['NGN','USD','GBP','EUR'].includes(currency)) return NextResponse.json({ message: 'Choose an available currency.' }, { status: 422 });
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(amountRaw) || !Number.isFinite(amount) || amount <= 0) return NextResponse.json({ message: 'Enter a valid amount sent (up to two decimal places).' }, { status: 422 });
  if (transactionReference.length < 4 || transactionReference.length > 160) return NextResponse.json({ message: 'Enter your bank transaction reference.' }, { status: 422 });
  if (receipt !== null && !(receipt instanceof File)) return NextResponse.json({ message: 'Invalid receipt upload.' }, { status: 422 });
  const receiptFile = receipt instanceof File && receipt.size > 0 ? receipt : null;
  if (receiptFile && receiptFile.size > MAX_RECEIPT_BYTES) return NextResponse.json({ message: 'Receipt must be 3 MB or smaller.' }, { status: 413 });
  if (receiptFile && !ALLOWED_RECEIPT_TYPES.has(receiptFile.type)) return NextResponse.json({ message: 'Upload a JPG, PNG, WebP or PDF receipt.' }, { status: 415 });
  const receiptBytes = receiptFile ? Buffer.from(await receiptFile.arrayBuffer()) : Buffer.alloc(0);
  const actualMime = receiptFile ? detectReceiptMime(receiptBytes) : null;
  if (receiptFile && (!actualMime || !ALLOWED_RECEIPT_TYPES.has(actualMime))) return NextResponse.json({ message: 'The uploaded file is not a valid JPG, PNG, WebP or PDF receipt.' }, { status: 415 });

  const db = await getDatabase();
  try {
    const ipAddress = getClientIp(request);
    const ipHash = createHash('sha256').update(`${process.env.JWT_SECRET || 'mesca-support-rate-limit'}:${ipAddress}`).digest('hex');
    const rateKey = `support:${ipHash}`;
    const now = Math.floor(Date.now() / 1000);
    const rate = await db.prepare('SELECT count, reset_at FROM login_rate_limits WHERE key = ?').get(rateKey) as { count: number; reset_at: number } | undefined;
    if (rate && Number(rate.reset_at) > now && Number(rate.count) >= 5) {
      return NextResponse.json({ message: 'Too many payment confirmation attempts. Please try again later.' }, { status: 429 });
    }
    if (rate && Number(rate.reset_at) > now) {
      await db.prepare('UPDATE login_rate_limits SET count = count + 1 WHERE key = ?').run(rateKey);
    } else {
      await db.prepare(`INSERT INTO login_rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at`).run(rateKey, now + 3600);
    }

    const campaign = await db.prepare('SELECT id, title FROM support_campaigns WHERE id = ? AND is_enabled = 1').get(campaignId) as { id: string; title: string } | undefined;
    if (!campaign) return NextResponse.json({ message: 'This support campaign is no longer available.' }, { status: 404 });
    const paymentMethod = await db.prepare('SELECT currency FROM support_payment_methods WHERE currency = ? AND is_enabled = 1').get(currency);
    if (!paymentMethod) return NextResponse.json({ message: 'That payment currency is not currently available.' }, { status: 422 });

    const id = generateId();
    const receiptData = receiptFile ? receiptBytes.toString('base64') : '';
    const receiptFilename = receiptFile ? receiptFile.name.replace(/[\r\n\\/]/g, '_').slice(0, 180) : '';
    try {
      await db.prepare(`INSERT INTO support_contributions
        (id, campaign_id, campaign_title, supporter_name, supporter_email, currency, amount, transaction_reference, receipt_filename, receipt_mime, receipt_data)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, campaign.id, campaign.title, supporterName, supporterEmail || null, currency, amountRaw, transactionReference, receiptFilename, actualMime ?? '', receiptData);
    } catch (error: any) {
      if (String(error?.message ?? '').toLowerCase().includes('unique')) {
        return NextResponse.json({ message: 'That transaction reference has already been submitted.' }, { status: 409 });
      }
      throw error;
    }
    if (isEmailDeliveryConfigured()) {
      try {
        await sendTransactionalEmail({
          to: PUBLIC_CONTACT_EMAIL,
          subject: `Support payment confirmation received · ${currency} ${amount}`,
          html: `<div style="font-family:Arial,sans-serif;line-height:1.6"><h2>New support payment claim</h2><p><strong>Campaign:</strong> ${escapeEmailHtml(campaign.title)}</p><p><strong>Supporter:</strong> ${escapeEmailHtml(supporterName)}</p><p><strong>Amount:</strong> ${amount} ${currency}</p><p><strong>Reference:</strong> ${escapeEmailHtml(transactionReference)}</p><p>Status: Pending verification. Check the receiving bank account before confirming.</p><p><a href="${(process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin).replace(/\/$/, '')}/admin/support-campaigns">Review in admin dashboard</a></p></div>`,
          text: `New support payment claim: ${campaign.title}; ${supporterName}; ${amount} ${currency}; reference ${transactionReference}. Pending verification.`,
        });
      } catch (error) { console.error('[support:contributions] admin notification email failed', error); }
    }
    return NextResponse.json({ message: 'Your payment confirmation has been submitted. It will remain pending until the transfer is verified in the receiving account.', reference: id }, { status: 201 });
  } catch (error) {
    console.error('[support:contributions] submission failed', error);
    return NextResponse.json({ message: 'We could not submit your confirmation. Please try again.' }, { status: 500 });
  } finally { db.close(); }
}
