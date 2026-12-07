import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { requireCsrf } from '@/lib/api-guard';
import { getDatabase, generateId } from '@/lib/db';
import { isEmailDeliveryConfigured, sendTransactionalEmail, escapeEmailHtml } from '@/lib/email';

export const dynamic = 'force-dynamic';

function siteUrl(request: NextRequest) {
  return (process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin).replace(/\/$/, '');
}

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  if (!isEmailDeliveryConfigured()) {
    return NextResponse.json({ message: 'Newsletter email delivery is being configured. Please try again later.' }, { status: 503 });
  }

  let body: { email?: string; source?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 }); }
  const email = String(body.email ?? '').trim().toLowerCase();
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ message: 'A valid email address is required.' }, { status: 422 });
  }

  const confirmationToken = randomBytes(32).toString('hex');
  const unsubscribeToken = randomBytes(32).toString('hex');
  const db = await getDatabase();
  try {
    const existing = await db.prepare('SELECT id, status FROM newsletter_subscribers WHERE email = ?').get(email) as { id: string; statu¶»§q«^