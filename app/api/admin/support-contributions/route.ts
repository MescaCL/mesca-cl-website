import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin, requireCsrf, getClientIp } from '@/lib/api-guard';
import { auditLog } from '@/lib/auth';
import { getSession } from '@/lib/session';
import { getDatabase } from '@/lib/db';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';
import { escapeEmailHtml, isEmailDeliveryConfigured, sendTransactionalEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

export async function GET() {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  const db = await getDatabase();
  try {
    const data = await db.prepare(`SELECT id, campaign_id, campaign_title, supporter_name, supporter_email, currency, amount,
      transaction_reference, receipt_filename, receipt_mime, status, review_note, submitted_at, reviewed_at
      FROM support_contributions ORDER BY submitted_at DESC LIMIT 500`).all();
    return NextResponse.json({ data });
  } catch (error) {
    console.error('[admin:support-contributions] list failed', error);
    return NextResponse.json({ message: 'Could not load contributions.' }, { status: 500 });
  } finally { db.close(); }
}

export async function PUT(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  let body: { id?: string; status?: string; reviewNote?: string };
  try { body = await request.json(); ¶»§q«^