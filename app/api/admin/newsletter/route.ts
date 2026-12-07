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
    return NextResponse.json({ message: 'Could not load subscribers.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  if (!isEmailDeliveryConfigured()) {
    return NextResponse.json({ message: 'Email delivery is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL in Vercel.' }, { status: 503 });
  }

  let body: { postId?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 }); }
  if (!body.postId) return NextResponse.json({ message: 'Choose a published post to announce.' }, { status: 422 });

  try {
    const post = (await getPosts({})).find((item) => item.id === body.postId && item.status === 'published');
    if (!post) return NextResponse.json({ message: 'Only published posts can be emailed to subscribers.' }, { status: 404 });

    const db = await getDatabase();
    let subscribers: Array<{ id: string; email: string; unsubscribe_token: string | null }>;
    try {
      subscribers = await db.prepare("SELECT id, email, unsubscribe_token FROM newsletter_subscribers WHERE status = 'active' ORDER BY subscribed_at ASC LIMIT 500").all() as Array<{ id: string; email: string; unsubscribe_token: string | null }>;
      for (const subscriber of subscribers) {
        if (!subscriber.unsubscribe_token) {
          const token = randomBytes(32).toString('hex');
          await db.prepare('UPDATE newsletter_subscribers SET unsubscribe_token = ? WHERE id = ?').run(token, subscriber.id);
          subscriber.unsubscribe_token = token;
        }
      }
    } finally { db.close(); }

    const baseUrl = siteUrl(request);
    const articleUrl = `${baseUrl}/blog/${encodeURIComponent(post.slug)}`;
    const title = escapeEmailHtml(post.title);
    const excerpt = escapeEmailHtml(post.excerpt || 'A new update is available on Mesca CL.');
    const messages = subscribers.map((subscriber) => {
      const unsubscribeUrl = baseUrl + '/api/newsletter/unsubscribe?token=' + subscriber.unsubscribe_token;
      return {
        to: subscriber.email,
        subject: 'New from Mesca CL: ' + post.title,
        replyTo: PUBLIC_CONTACT_EMAIL,
        html: '<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;line-height:1.65;color:#222"><p style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#777">MESCA CL · NEW POST</p><h1 style="font-size:26px;line-height:1.25">' + title + '</h1><p>' + excerpt + '</p><p><a href="' + articleUrl + '" style="display:inline-block;padding:12px 20px;background:#111;color:#fff;text-decoration:none;border-radius:6px">Read the post</a></p><hr style="border:0;border-top:1px solid #ddd;margin:28px 0"><p style="font-size:12px;color:#777">You received this because you confirmed your Mesca CL newsletter subscription. <a href="' + unsubscribeUrl + '">Unsubscribe</a>.</p></div>',
        text: 'New from Mesca CL: ' + post.title + '\n\n' + (post.excerpt || 'A new update is available.') + '\n\nRead: ' + articleUrl + '\n\nUnsubscribe: ' + unsubscribeUrl,
        headers: { 'List-Unsubscribe': '<' + unsubscribeUrl + '>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
      };
    });
    let sent = 0;
    let failed = 0;
    const errors: string[] = [];
    for (let index = 0; index < messages.length; index += 100) {
      const batch = messages.slice(index, index + 100);
      try {
        await sendTransactionalEmailBatch(batch);
        sent += batch.length;
      } catch (error) {
        failed += batch.length;
        errors.push(error instanceof Error ? error.message.slice(0, 200) : 'Email batch failed');
      }
    }

    await auditLog((await getSession())?.userId ?? null, 'send_newsletter', 'post', post.id, `sent=${sent}; failed=${failed}`, getClientIp(request));
    return NextResponse.json({ message: `Newsletter send finished. ${sent} sent, ${failed} failed.`, sent, failed, total: subscribers.length, errors: errors.slice(0, 10) });
  } catch (error) {
    console.error('[admin:newsletter] send failed', error);
    return NextResponse.json({ message: 'Could not send the newsletter.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  const email = request.nextUrl.searchParams.get('email');
  if (!email) return NextResponse.json({ message: 'An email is required.' }, { status: 400 });
  try {
    const deleted = await deleteNewsletterSubscriber(email);
    if (!deleted) return NextResponse.json({ message: 'Subscriber not found.' }, { status: 404 });
    await auditLog((await getSession())?.userId ?? null, 'delete_newsletter_subscriber', 'newsletter_subscriber', email, 'deleted', getClientIp(request));
    return NextResponse.json({ message: 'Subscriber removed.' });
  } catch (error) {
    console.error('[admin:newsletter] delete failed', error);
    return NextResponse.json({ message: 'Could not remove subscriber.' }, { status: 500 });
  }
}
