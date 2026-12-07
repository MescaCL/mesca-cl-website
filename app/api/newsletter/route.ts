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
    const existing = await db.prepare('SELECT id, status FROM newsletter_subscribers WHERE email = ?').get(email) as { id: string; status: string } | undefined;
    if (existing?.status === 'active') {
      return NextResponse.json({ message: 'This email is already subscribed.' });
    }
    if (existing) {
      await db.prepare(`UPDATE newsletter_subscribers SET status = 'pending', source = ?, subscribed_at = CURRENT_TIMESTAMP,
        unsubscribed_at = NULL, confirmation_token = ?, unsubscribe_token = COALESCE(unsubscribe_token, ?) WHERE id = ?`)
        .run(String(body.source ?? 'website').slice(0, 80), confirmationToken, unsubscribeToken, existing.id);
    } else {
      await db.prepare(`INSERT INTO newsletter_subscribers (id, email, status, source, confirmation_token, unsubscribe_token)
        VALUES (?, ?, 'pending', ?, ?, ?)`)
        .run(generateId(), email, String(body.source ?? 'website').slice(0, 80), confirmationToken, unsubscribeToken);
    }
  } catch (error) {
    console.error('[newsletter] subscriber save failed', error);
    return NextResponse.json({ message: 'Could not save your subscription.' }, { status: 500 });
  } finally { db.close(); }

  const confirmUrl = `${siteUrl(request)}/api/newsletter/confirm?token=${confirmationToken}`;
  try {
    await sendTransactionalEmail({
      to: email,
      subject: 'Confirm your Mesca CL newsletter subscription',
      replyTo: 'mescacl@gmail.com',
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;line-height:1.6;color:#222"><h2>Confirm your subscription</h2><p>You asked to receive updates from Mesca CL about new writing, projects and milestones.</p><p><a href="${confirmUrl}" style="display:inline-block;padding:12px 20px;background:#111;color:#fff;text-decoration:none;border-radius:6px">Confirm subscription</a></p><p>If you did not request this, you can ignore this email.</p></div>`,
      text: `Confirm your Mesca CL newsletter subscription: ${confirmUrl}`,
    });
    return NextResponse.json({ message: 'Check your inbox for a confirmation link. You will only receive updates after confirming your email.' }, { status: 202 });
  } catch (error) {
    console.error('[newsletter] confirmation email failed', error);
    return NextResponse.json({ message: 'Your address was saved, but the confirmation email could not be sent. Please try again shortly.' }, { status: 503 });
  }
}
