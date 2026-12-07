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
    await auditLog((await getSession())?.userId ?? null, status, 'support_contribution', body.id, String(body.reviewNote ?? '').slice(0, 1000) || null, getClientIp(request));
    return NextResponse.json({ message: status === 'confirmed' ? 'Contribution confirmed.' : 'Contribution rejected.' });
  } catch (error) {
    console.error('[admin:support-contributions] review failed', error);
    return NextResponse.json({ message: 'Could not update contribution.' }, { status: 500 });
  } finally { db.close(); }
}


export async function DELETE(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  let body: { id?: string; confirm?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 });
  }
  if (!body.id || body.confirm !== 'REMOVE_TEST_SUBMISSION') {
    return NextResponse.json({ message: 'A contribution ID and explicit test-removal confirmation are required.' }, { status: 422 });
  }

  const db = await getDatabase();
  try {
    const existing = await db.prepare(
      'SELECT supporter_name, supporter_email, campaign_title, currency, amount, status FROM support_contributions WHERE id = ?'
    ).get(body.id) as { supporter_name: string; supporter_email: string | null; campaign_title: string; currency: string; amount: number; status: string } | undefined;
    if (!existing) return NextResponse.json({ message: 'Submission not found; it may already have been removed.' }, { status: 404 });

    await auditLog(
      (await getSession())?.userId ?? null,
      'removed_test_submission',
      'support_contribution',
      body.id,
      'Admin-confirmed test submission cleanup',
      getClientIp(request)
    );
    const result = await db.prepare('DELETE FROM support_contributions WHERE id = ?').run(body.id);
    if (!result.changes) return NextResponse.json({ message: 'Submission not found.' }, { status: 404 });
    return NextResponse.json({ message: 'Test submission removed.' });
  } catch (error) {
    console.error('[admin:support-contributions] test cleanup failed', error);
    return NextResponse.json({ message: 'Could not remove test submission.' }, { status: 500 });
  } finally { db.close(); }
}
