import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin, requireCsrf, getClientIp } from '@/lib/api-guard';
import { auditLog } from '@/lib/auth';
import { getSession } from '@/lib/session';
import { getDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';

const DEFAULT_BOOK_EMAIL_TEMPLATE = {
  subject: 'Your complete copy of {{book_title}} is ready — {{order_reference}}',
  preheader: 'Your payment has been confirmed. Your complete digital book is ready.',
  heading: 'Your book is ready.',
  intro: 'Thank you for choosing to go beyond the preview. Your payment has been reviewed and confirmed, and your complete digital copy is now available.',
  confirmation: 'Your order is confirmed. You can read the complete book online or download a copy to your device.',
  buttonLabel: 'Read your complete book',
  afterButton: 'Keep this email somewhere safe. You can return to the same secure link whenever you want. If you have trouble opening your book, reply to this email.',
  closing: 'Thank you again for your purchase and for supporting my work. I hope you find something valuable in these pages.',
  signature: 'With appreciation,\\nMesca CL',
};

const EMAIL_TEMPLATE_FIELDS = Object.keys(DEFAULT_BOOK_EMAIL_TEMPLATE) as Array<keyof typeof DEFAULT_BOOK_EMAIL_TEMPLATE>;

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
    const savedTemplate = await db.prepare(
      "SELECT value FROM site_settings WHERE key = 'book_delivery_email_template' LIMIT 1"
    ).get() as { value: string | null } | undefined;
    let emailTemplate = { ...DEFAULT_BOOK_EMAIL_TEMPLATE };
    if (savedTemplate?.value) {
      try {
        const parsed = JSON.parse(savedTemplate.value) as Record<string, unknown>;
        for (const key of EMAIL_TEMPLATE_FIELDS) {
          if (typeof parsed[key] === 'string') emailTemplate[key] = String(parsed[key]).slice(0, key === 'signature' ? 500 : 1200);
        }
      } catch {
        console.warn('[admin:book-orders] saved delivery email template is invalid JSON; defaults loaded');
      }
    }
    return NextResponse.json({ data, emailTemplate });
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

  let body: { id?: string; status?: string; adminNote?: string; action?: string; emailTemplate?: Record<string, unknown> };
  try { body = await request.json(); }
  catch { return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 }); }

  if (body.action === 'save_email_template') {
    const source = body.emailTemplate ?? {};
    const template: Record<string, string> = {};
    const limits: Record<string, number> = { subject: 180, preheader: 240, heading: 160, intro: 1200, confirmation: 1200, buttonLabel: 80, afterButton: 1200, closing: 1200, signature: 500 };
    for (const key of EMAIL_TEMPLATE_FIELDS) {
      const value = source[key];
      if (typeof value !== 'string' || value.length > limits[key]) {
        return NextResponse.json({ message: 'Please check the email template fields. One or more fields are invalid or too long.' }, { status: 422 });
      }
      template[key] = value.trim();
    }
    if (!template.subject || !template.heading || !template.buttonLabel) {
      return NextResponse.json({ message: 'Email subject, heading and button label are required.' }, { status: 422 });
    }
    const templateDb = await getDatabase();
    try {
      await templateDb.prepare(`
        INSERT INTO site_settings (key, value, category) VALUES ('book_delivery_email_template', ?, 'general')
        ON CONFLICT(key) DO UPDATE SET value = excluded.value, category = excluded.category, updated_at = CURRENT_TIMESTAMP
      `).run(JSON.stringify(template));
      return NextResponse.json({ message: 'Book delivery email template saved.', emailTemplate: template });
    } catch (error) {
      console.error('[admin:book-orders] email template save failed', error);
      return NextResponse.json({ message: 'Could not save the email template.' }, { status: 500 });
    } finally { templateDb.close(); }
  }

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
