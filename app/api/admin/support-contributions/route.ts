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
  try { body = await request.json(); } catch { return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 }); }
  if (!body.id || !['confirmed','rejected'].includes(body.status ?? '')) return NextResponse.json({ message: 'A valid contribution and review status are required.' }, { status: 422 });
  const status = body.status as 'confirmed' | 'rejected';
  const db = await getDatabase();
  try {
    const existing = await db.prepare('SELECT supporter_name, supporter_email, campaign_title, currency, amount, status FROM support_contributions WHERE id = ?').get(body.id) as { supporter_name: string; supporter_email: string | null; campaign_title: string; currency: string; amount: number; status: string } | undefined;
    if (!existing) return NextResponse.json({ message: 'Contribution not found.' }, { status: 404 });
    const result = await db.prepare(`UPDATE support_contributions SET status = ?, review_note = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ?`)
      .run(status, String(body.reviewNote ?? '').slice(0, 1000) || null, body.id);
    if (!result.changes) return NextResponse.json({ message: 'Contribution not found.' }, { status: 404 });
    await auditLog(getSession()?.userId ?? null, status, 'support_contribution', body.id, String(body.reviewNote ?? '').slice(0, 1000) || null, getClientIp(request));
    if (status === 'confirmed' && existing.status !== 'confirmed' && existing.supporter_email && isEmailDeliveryConfigured()) {
      try {
        await sendTransactionalEmail({
          to: existing.supporter_email,
          replyTo: PUBLIC_CONTACT_EMAIL,
          subject: 'Thank you for supporting Mesca CL',
          html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;line-height:1.6;color:#222"><h2>Thank you, ${escapeEmailHtml(existing.supporter_name)}.</h2><p>Your contribution of ${existing.amount} ${escapeEmailHtml(existing.currency)} towards <strong>${escapeEmailHtml(existing.campaign_title)}</strong> has been verified.</p><p>I appreciate your support.</p><p>— Mesca CL</p></div>`,
          text: `Thank you, ${existing.supporter_name}. Your contribution of ${existing.amount} ${existing.currency} towards ${existing.campaign_title} has been verified. I appreciate your support. — Mesca CL`,
        });
      } catch (error) { console.error('[admin:support-contributions] thank-you email failed', error); }
    }
    return NextResponse.json({ message: status === 'confirmed' ? 'Contribution confirmed.' : 'Contribution rejected.' });
  } catch (error) {
    console.error('[admin:support-contributions] review failed', error);
    return NextResponse.json({ message: 'Could not update contribution.' }, { status: 500 });
  } finally { db.close(); }
}
