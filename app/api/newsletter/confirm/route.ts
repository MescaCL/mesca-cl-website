import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token') ?? '';
  if (!/^[a-f0-9]{64}$/.test(token)) return NextResponse.redirect(new URL('/newsletter/confirmed?status=invalid', request.url));
  const db = await getDatabase();
  try {
    const result = await db.prepare(`UPDATE newsletter_subscribers SET status = 'active', confirmation_token = NULL,
      confirmed_at = CURRENT_TIMESTAMP WHERE confirmation_token = ? AND status = 'pending'`).run(token);
    if (result.changes) return NextResponse.redirect(new URL('/newsletter/confirmed', request.url));
    return NextResponse.redirect(new URL('/newsletter/confirmed?status=invalid', request.url));
  } catch (error) {
    console.error('[newsletter] confirmation failed', error);
    return NextResponse.redirect(new URL('/newsletter/confirmed?status=error', request.url));
  } finally { db.close(); }
}
