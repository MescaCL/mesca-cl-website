import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';

async function unsubscribe(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  const db = await getDatabase();
  try {
    const result = await db.prepare(`UPDATE newsletter_subscribers SET status = 'unsubscribed', unsubscribed_at = CURRENT_TIMESTAMP,
      confirmation_token = NULL WHERE unsubscribe_token = ?`).run(token);
    return result.changes > 0;
  } finally { db.close(); }
}

export async function GET(request: NextRequest) {
  const changed = await unsubscribe(request.nextUrl.searchParams.get('token') ?? '');
  return NextResponse.redirect(new URL(changed ? '/newsletter/unsubscribed' : '/newsletter/unsubscribed?status=invalid', request.url));
}

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const token = String(form?.get('token') ?? request.nextUrl.searchParams.get('token') ?? '');
  await unsubscribe(token);
  return new Response(null, { status: 200, headers: { 'Content-Type': 'text/plain' } });
}
