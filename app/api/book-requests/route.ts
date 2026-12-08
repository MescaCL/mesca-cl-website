import { createHash, randomInt } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireCsrf, getClientIp } from '@/lib/api-guard';
import { getDatabase, generateId } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;

  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ message: 'Please submit the request form again.' }, { status: 400 }); }

  if (String(form.get('website') ?? '').trim()) {
    return NextResponse.json({ message: 'Your request has been received.', reference: 'MCL-PH-RECEIVED' }, { status: 201 });
  }

  const bookId = String(form.get('bookId') ?? '').trim();
  const name = String(form.get('name') ?? '').trim();
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const phone = String(form.get('phone') ?? '').trim();
  const whatsapp = String(form.get('whatsapp') ?? '').trim();
  const country = String(form.get('country') ?? '').trim();
  const state = String(form.get('state') ?? '').trim();
  const city = String(form.get('city') ?? '').trim();
  const address = String(form.get('address') ?? '').trim();
  const quantity = Number(form.get('quantity') ?? 1);
  const deliveryNotes = String(form.get('deliveryNotes') ?? '').trim();

  if (!bookId || name.length < 2 || name.length > 160 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      phone.length < 6 || phone.length > 40 || whatsapp.length > 40 ||
      country.length < 2 || country.length > 100 ||
      state.length < 2 || state.length > 100 ||
      city.length < 2 || city.length > 100 ||
      address.length < 5 || address.length > 500 ||
      !Number.isInteger(quantity) || quantity < 1 || quantity > 20 ||
      deliveryNotes.length > 300) {
    return NextResponse.json({ message: 'Please check your contact and delivery details.' }, { status: 422 });
  }

  const db = await getDatabase();
  try {
    const ip = getClientIp(request);
    const ipHash = createHash('sha256').update(`${process.env.JWT_SECRET || 'mesca-book-request-rate-limit'}:${ip}`).digest('hex');
    const rateKey = `physical-book-request:${ipHash}`;
    const now = Math.floor(Date.now() / 1000);
    const rate = await db.prepare('SELECT count, reset_at FROM login_rate_limits WHERE key = ?').get(rateKey) as { count: number; reset_at: number } | undefined;
    if (rate && Number(rate.reset_at) > now && Number(rate.count) >= 5) {
      return NextResponse.json({ message: 'Too many requests. Please try again later.' }, { status: 429 });
    }
    if (rate && Number(rate.reset_at) > now) {
      await db.prepare('UPDATE login_rate_limits SET count = count + 1 WHERE key = ?').run(rateKey);
    } else {
      await db.prepare(`INSERT INTO login_rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at`).run(rateKey, now + 3600);
    }

    const book = await db.prepare(`
      SELECT id, title FROM posts
      WHERE id = ? AND post_type = 'book' AND status = 'published'
        AND (published_at IS NULL OR published_at <= CURRENT_TIMESTAMP)
      LIMIT 1
    `).get(bookId) as { id: string; title: string } | undefined;
    if (!book) return NextResponse.json({ message: 'This book is not currently available for requests.' }, { status: 404 });

    const id = generateId();
    const reference = `MCL-PH-${Date.now().toString(36).toUpperCase()}-${randomInt(1000, 9999)}`;
    const deliveryAddress = [address, city, state, country, deliveryNotes ? `Delivery notes: ${deliveryNotes}` : ''].filter(Boolean).join(', ');

    await db.prepare(`
      INSERT INTO book_orders (
        id, reference, book_id, book_title, order_type, customer_name, customer_email,
        customer_phone, customer_whatsapp, customer_country, delivery_address, quantity,
        currency, amount_minor, base_amount_ngn, exchange_rate, status
      ) VALUES (?, ?, ?, ?, 'physical', ?, ?, ?, ?, ?, ?, ?, 'NGN', 0, 0, 1, 'pending')
    `).run(id, reference, book.id, book.title, name, email, phone, whatsapp || null, country, deliveryAddress, quantity);

    return NextResponse.json({
      message: 'Your hard-copy request has been received. We will contact you to confirm availability, price and delivery.',
      reference,
    }, { status: 201 });
  } catch (error) {
    console.error('[physical-book-requests] submission failed', error);
    return NextResponse.json({ message: 'We could not submit your request right now. Please try again.' }, { status: 500 });
  } finally {
    db.close();
  }
}
