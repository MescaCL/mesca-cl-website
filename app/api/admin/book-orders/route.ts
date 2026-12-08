import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin, requireCsrf, getClientIp } from '@/lib/api-guard';
import { auditLog } from '@/lib/auth';
import { getSession } from '@/lib/session';
import { getDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  const db = await getDatabase();
  try {
    const data = await db.prepare(`
      SELECT id, reference, book_id, book_title, order_type, customer_name, customer_email,
        customer_phone, customer_whatsapp, customer_country, delivery_address, quantity,
        currency, amount_minor, base_amount_ngn, exchange_rate, payment_method,
        payment_reference, receipt_url, CASE WHEN receipt_data IS NOT NULL AND receipt_data != '' THEN 1 ELSE 0 END AS has_receipt, status, admin_note, confirmed_at, fulfilled_at,
        created_at, updated_at
      FROM book_orders ORDER BY created_at DESC LIMIT 500
    `).all();
    return NextResponse.json({ data });
  } catch (error) {
    console.error('[admin:book-orders] list failed', error);
    return NextResponse.json({ message: 'Could not load book orders.' }, { status: 500 });
  } finally { db.close(); }
}

export async function PUT(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  let body: { id?: string; status?: string; adminNote?: string };
  try { body = await request.json(); }
  catch { return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 }); }

  if (!body.id || !['under_review', 'paid', 'rejected', 'fulfilled', 'cancelled'].includes(body.status ?? '')) {
    return NextResponse.json({ message: 'A valid order and status are required.' }, { status: 422 });
  }

  const status = body.status as 'under_review' | 'paid' | 'rejected' | 'fulfilled' | 'cancelled';
  const db = await getDatabase();
  try {
    const existing = await db.prepare('SELECT id, status, reference FROM book_orders WHERE id = ?').get(body.id) as
      | { id: string; status: string; reference: string } | undefined;
    if (!existing) return NextResponse.json({ message: 'Book order not found.' }, { status: 404 });

    const allowedTransitions: Record<string, string[]> = {
      pending: ['under_review', 'paid', 'rejected', 'cancelled'],
      under_review: ['under_review', 'paid', 'rejected', 'cancelled'],
      paid: ['fulfilled'],
      fulfilled: [],
      rejected: [],
      cancelled: [],
    };
    if (!(allowedTransitions[existing.status] ?? []).includes(status)) {
      return NextResponse.json({
        message: `This order cannot move from ${existing.status} to ${status}.`,
      }, { status: 409 });
    }

    // Compare-and-set prevents two admins from applying conflicting transitions at once.
    const updateResult = await db.prepare(`
      UPDATE book_orders SET status = ?, admin_note = ?,
        confirmed_at = CASE WHEN ? = 'paid' THEN CURRENT_TIMESTAMP ELSE confirmed_at END,
        fulfilled_at = CASE WHEN ? = 'fulfilled' THEN CURRENT_TIMESTAMP ELSE fulfilled_at END,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND status = ?
    `).run(status, String(body.adminNote ?? '').slice(0, 1000) || null, status, status, body.id, existing.status);
    if (Number(updateResult.changes ?? 0) !== 1) {
      return NextResponse.json({ message: 'This order was updated by someone else. Refresh the order list and try again.' }, { status: 409 });
    }

    await auditLog((await getSession())?.userId ?? null, 'book_order_' + status, 'book_order',
      body.id, 'Order ' + existing.reference + ' changed from ' + existing.status + ' to ' + status,
      getClientIp(request));
    return NextResponse.json({ message: 'Book order updated.', status });
  } catch (error) {
    console.error('[admin:book-orders] update failed', error);
    return NextResponse.json({ message: 'Could not update book order.' }, { status: 500 });
  } finally { db.close(); }
}
