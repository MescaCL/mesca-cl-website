import { randomBytes } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin, requireCsrf, getClientIp } from '@/lib/api-guard';
import { auditLog } from '@/lib/auth';
import { getSession } from '@/lib/session';
import { getNewsletterSubscribers, deleteNewsletterSubscriber } from '@/lib/data';
import { getPosts } from '@/lib/data/content';
import { getDatabase } from '@/lib/db';
import { escapeEmailHtml, getEmailSenderAddress, isEmailDeliveryConfigured, sendTransactionalEmailBatch } from '@/lib/email';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';

export const dynamic = 'force-dynamic';

function siteUrl(request: NextRequest) {
  return (process.env.NEXT_PUBLIC_SITE_URL || request.nextUrl.origin).replace(/\/$/, '');
}

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  const status = request.nextUrl.searchParams.get('status');
  try {
    return NextResponse.json({
      data: (await getNewsletterSubscribers(status as string | undefined)).map(({ id, email, status, source, subscribed_at, unsubscribed_at }) => ({ id, email, status, source, subscribed_at, unsubscribed_at })),
      emailDeliveryConfigured: isEmailDeliveryConfigured(),
      emailSender: getEmailSenderAddress(),
    });
  } catch (error) {
    console.error('[admin:newsletter] list failed', error);
    return NextResponse.json({ message: 'Could not load subscribers.¶»§q«^