import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/api-guard';
import { getDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const db = await getDatabase();
  try {
    const [messages, orders] = await Promise.all([
      db.prepare("SELECT COUNT(*) AS count FROM contact_submissions WHERE status = 'new'").get() as Promise<{ count: number }>,
      db.prepare("SELECT COUNT(*) AS count FROM book_orders WHERE status IN ('pending', 'under_review')").get() as Promise<{ count: number }>,
    ]);
    return NextResponse.json(
      { messages: Number(messages?.count) || 0, orders: Number(orders?.count) || 0 },
      { headers: { 'Cache-Control': 'private, no-store, max-age=0' } },
    );
  } catch (error) {
    console.error('[admin:notifications] counts failed', error);
    return NextResponse.json({ message: 'Could not load notifications.' }, { status: 500 });
  } finally {
    db.close();
  }
}
