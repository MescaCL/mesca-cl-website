import { createHash, randomBytes } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, requireCsrf, getClientIp } from '@/lib/api-guard';
import { auditLog } from '@/lib/auth';
import { getSession } from '@/lib/session';
import { getDatabase } from '@/lib/db';
import { isBookCommerceEnabled } from '@/lib/book-commerce-config';

export const dynamic = 'force-dynamic';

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
        o.customer_email, o.status, p.soft_copy_pdf_url
      FROM book_orders o INNER JOIN posts p ON p.id = o.book_id
      WHERE o.id = ? LIMIT 1
    `).get(body.orderId) as {
      id: string; reference: string; book_title: string; order_type: string;
      customer_name: string; customer_email: string; status: string; soft_copy_pdf_url: string | null;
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
    // Keep the UTC marker so Date parsing is consistent across server regions and runtimes.
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await db.prepare(`
      UPDATE book_orders SET download_token_hash = ?, download_token_expires_at = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND status IN ('paid', 'fulfilled') AND order_type = 'digital'
    `).run(tokenHash, expiresAt, order.id);

    const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://mesca-cl-website.vercel.app').replace(/\/$/, '');
    const accessUrl = baseUrl + '/books/access/' + token;
    const recipientName = order.customer_name?.trim() || 'there';
    const subject = 'Your complete book is ready, ' + recipientName;
    const message = [
      'Hello ' + recipientName + ',',
      '',
      'Thank you for choosing to get the complete copy of ' + order.book_title + '.',
      '',
      "I'm genuinely glad you decided to go beyond the preview. There is something special about taking the time to explore an entire book, sit with its ideas and discover everything its pages have to offer.",
      '',
      'Your payment has been reviewed and confirmed. Your complete digital copy is now ready!',
      '',
      'YOUR BOOK',
      order.book_title,
      'Order reference: ' + order.reference,
      '',
      'YOUR COMPLETE BOOK IS WAITING FOR YOU',
      accessUrl,
      '',
      'Your book is available directly on the Mesca CL website. Simply open the link above to access your personal reading page, where you can enjoy the complete book in our online reader.',
      '',
      'You can read at your own pace, move between pages and zoom in whenever you need to. And if you would prefer to keep a copy on your device, you will also find a DOWNLOAD PDF option inside the reader. This allows you to download and save the complete book to your phone, tablet or computer, so you can return to it whenever you wish.',
      '',
      'Please keep this email somewhere safe so you can easily access your book again. If you have any difficulty opening or downloading your copy, simply reply to this email and I will be happy to help.',
      '',
      'Thank you again for your purchase and for supporting my work. I hope you find something valuable in these pages, and that the ideas stay with you long after you have finished reading.',
      '',
      'Enjoy the book!',
      '',
      'With appreciation,',
      'Mesca CL'
    ].join('\n');

    await auditLog((await getSession())?.userId ?? null, 'book_delivery_link_created', 'book_order',
      order.id, 'Created a 30-day secure book access link for order ' + order.reference, getClientIp(request));

    const params = new URLSearchParams({ view: 'cm', fs: '1', to: order.customer_email, su: subject, body: message });
    return NextResponse.json({ draftUrl: 'https://mail.google.com/mail/?' + params.toString(), expiresAt });
  } catch (error) {
    console.error('[admin:book-orders:delivery-email] failed', error);
    return NextResponse.json({ message: 'Could not prepare the book delivery email.' }, { status: 500 });
  } finally { db.close(); }
}
