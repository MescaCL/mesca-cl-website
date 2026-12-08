import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/api-guard';
import { getDatabase } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  const { id } = await context.params;
  const db = await getDatabase();
  try {
    const row = await db.prepare('SELECT receipt_data, receipt_mime, receipt_filename FROM book_orders WHERE id = ?').get(id) as
      { receipt_data: string | null; receipt_mime: string | null; receipt_filename: string | null } | undefined;
    if (!row || !row.receipt_data || !row.receipt_mime) {
      return NextResponse.json({ message: 'No receipt was provided for this order.' }, { status: 404 });
    }
    const bytes = Buffer.from(row.receipt_data, 'base64');
    const safeName = (row.receipt_filename || 'book-order-receipt').replace(/[\r\n"\\]/g, '_').slice(0, 180);
    return new Response(bytes, { status: 200, headers: {
      'Content-Type': row.receipt_mime,
      'Content-Length': String(bytes.byteLength),
      'Content-Disposition': `inline; filename="${safeName}"`,
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
    }});
  } catch (error) {
    console.error('[admin:book-orders] receipt read failed', error);
    return NextResponse.json({ message: 'Could not load order receipt.' }, { status: 500 });
  } finally { db.close(); }
}
