import { createHash, randomInt } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireCsrf, getClientIp } from '@/lib/api-guard';
import { getDatabase, generateId } from '@/lib/db';
import { isBookCommerceEnabled } from '@/lib/book-commerce-config';
import { BOOK_CURRENCIES, getNgnExchangeRate, type BookCurrency } from '@/lib/book-currency';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_RECEIPT_BYTES = 3 * 1024 * 1024;
const ALLOWED_RECEIPT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

function detectMime(bytes: Buffer): string | null {
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

export async function POST(request: NextRequest) {
  if (!isBookCommerceEnabled()) return NextResponse.json({ message: 'Digital book checkout is temporarily unavailable. Please contact us for availability.' }, { status: 503 });
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;

  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ message: 'Please submit the order form again.' }, { status: 400 }); }

  if (String(form.get('website') ?? '').trim()) {
    return NextResponse.json({ message: 'Your order has been received for review.' }, { status: 201 });
  }

  const bookId = String(form.get('bookId') ?? '').trim();
  const name = String(form.get('name') ?? '').trim();
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const phone = String(form.get('phone') ?? '').trim();
  const whatsapp = String(form.get('whatsapp') ?? '').trim();
  const country = String(form.get('country') ?? 'Nigeria').trim();
  const requestedCurrency = String(form.get('currency') ?? 'NGN').trim().toUpperCase();
  const paymentReference = String(form.get('paymentReference') ?? '').trim();
  const receipt = form.get('receipt');

  if (!bookId || name.length < 2 || name.length > 160 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      phone.length < 6 || phone.length > 40 ||
      whatsapp.length > 40 || country.length < 2 || country.length > 100 ||
      paymentReference.length > 160 || !BOOK_CURRENCIES.includes(requestedCurrency as BookCurrency)) {
    return NextResponse.json({ message: 'Please check your name, email, phone number and country.' }, { status: 422 });
  }
  if (receipt !== null && !(receipt instanceof File)) return NextResponse.json({ message: 'Invalid receipt upload.' }, { status: 422 });
  const receiptFile = receipt instanceof File && receipt.size > 0 ? receipt : null;
  if (!receiptFile) return NextResponse.json({ message: 'Please upload your bank-transfer receipt or screenshot before submitting the order.' }, { status: 422 });
  if (receiptFile.size > MAX_RECEIPT_BYTES) return NextResponse.json({ message: 'Your receipt must be 3 MB or smaller.' }, { status: 413 });
  if (receiptFile && !ALLOWED_RECEIPT_TYPES.has(receiptFile.type)) return NextResponse.json({ message: 'Upload a JPG, PNG, WebP or PDF receipt.' }, { status: 415 });
  const receiptBytes = receiptFile ? Buffer.from(await receiptFile.arrayBuffer()) : Buffer.alloc(0);
  const receiptMime = receiptFile ? detectMime(receiptBytes) : null;
  if (receiptFile && (!receiptMime || !ALLOWED_RECEIPT_TYPES.has(receiptMime))) return NextResponse.json({ message: 'The uploaded file is not a valid receipt.' }, { status: 415 });

  const db = await getDatabase();
  try {
    const ip = getClientIp(request);
    const ipHash = createHash('sha256').update(`${process.env.JWT_SECRET || 'mesca-book-order-rate-limit'}:${ip}`).digest('hex');
    const rateKey = `book-order:${ipHash}`;
    const now = Math.floor(Date.now() / 1000);
    const rate = await db.prepare('SELECT count, reset_at FROM login_rate_limits WHERE key = ?').get(rateKey) as { count: number; reset_at: number } | undefined;
    if (rate && Number(rate.reset_at) > now && Number(rate.count) >= 5) {
      return NextResponse.json({ message: 'Too many order attempts. Please try again later.' }, { status: 429 });
    }
    if (rate && Number(rate.reset_at) > now) {
      await db.prepare('UPDATE login_rate_limits SET count = count + 1 WHERE key = ?').run(rateKey);
    } else {
      await db.prepare(`INSERT INTO login_rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at`).run(rateKey, now + 3600);
    }

    const book = await db.prepare(`
      SELECT id, title, soft_copy_enabled, soft_copy_price_ngn, soft_copy_pdf_url,
        book_access_mode, book_rights_confirmed
      FROM posts WHERE id = ? AND post_type = 'book' AND status = 'published'
        AND (published_at IS NULL OR published_at <= CURRENT_TIMESTAMP)
      LIMIT 1
    `).get(bookId) as {
      id: string; title: string; soft_copy_enabled: number; soft_copy_price_ngn: number;
      soft_copy_pdf_url: string | null; book_access_mode: string; book_rights_confirmed: number;
    } | undefined;

    if (!book || Number(book.soft_copy_enabled) !== 1 || book.book_access_mode === 'free' ||
        Number(book.soft_copy_price_ngn) <= 0 || !book.soft_copy_pdf_url ||
        Number(book.book_rights_confirmed) !== 1) {
      return NextResponse.json({ message: 'This book is not currently available for digital purchase.' }, { status: 409 });
    }
    const currency = requestedCurrency as BookCurrency;
    const paymentMethod = await db.prepare('SELECT currency FROM support_payment_methods WHERE currency = ? AND is_enabled = 1').get(currency);
    if (!paymentMethod) return NextResponse.json({ message: 'The selected currency is not currently enabled for book payments. Please choose another available currency.' }, { status: 503 });
    let exchangeRate = 1;
    try { exchangeRate = await getNgnExchangeRate(currency); }
    catch { return NextResponse.json({ message: 'A current exchange rate is temporarily unavailable. Please try again or choose another currency.' }, { status: 503 }); }

    const id = generateId();
    const reference = `MCL-${Date.now().toString(36).toUpperCase()}-${randomInt(1000, 9999)}`;
    const price = Number(book.soft_copy_price_ngn);
    const amount = price * exchangeRate;
    const amountMinor = Math.round(amount * 100);
    const receiptFilename = receiptFile ? receiptFile.name.replace(/[\r\n\\/]/g, '_').slice(0, 180) : null;

    await db.prepare(`
      INSERT INTO book_orders (
        id, reference, book_id, book_title, order_type, customer_name, customer_email,
        customer_phone, customer_whatsapp, customer_country, quantity, currency,
        amount_minor, base_amount_ngn, exchange_rate, payment_method, payment_reference,
        receipt_data, receipt_mime, receipt_filename, status
      ) VALUES (?, ?, ?, ?, 'digital', ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, 'Bank transfer', ?, ?, ?, ?, 'pending')
    `).run(id, reference, book.id, book.title, name, email, phone, whatsapp || null, country,
      currency, amountMinor, price, exchangeRate, paymentReference || null, receiptFile ? receiptBytes.toString('base64') : null,
      receiptMime, receiptFilename);

    return NextResponse.json({
      message: 'Your order has been submitted. It will remain pending until the transfer is independently verified.',
      reference,
      amount,
      currency,
      baseAmountNgn: price,
      exchangeRate,
    }, { status: 201 });
  } catch (error) {
    console.error('[book-orders] order submission failed', error);
    return NextResponse.json({ message: 'We could not submit your order right now. Please try again.' }, { status: 500 });
  } finally { db.close(); }
}
