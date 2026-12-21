import { createHash } from 'node:crypto';
import { get, issueSignedToken, presignUrl } from '@vercel/blob';
import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';
import { getPrivateBookStorageToken, isValidPrivateBookObjectKey } from '@/lib/private-book-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const { token } = await context.params;
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return NextResponse.json({ message: 'This book link is invalid.' }, { status: 404 });
  }

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const db = await getDatabase();
  let order: { status: string; order_type: string; download_token_expires_at: string | null; soft_copy_pdf_url: string | null } | undefined;
  try {
    order = await db.prepare(`
      SELECT o.status, o.order_type, o.download_token_expires_at, p.soft_copy_pdf_url
      FROM book_orders o
      INNER JOIN posts p ON p.id = o.book_id
      WHERE o.download_token_hash = ?
      LIMIT 1
    `).get(tokenHash) as typeof order;
  } finally {
    db.close();
  }

  if (!order || order.order_type !== 'digital' || !['paid', 'fulfilled'].includes(order.status) ||
      (order.download_token_expires_at && new Date(order.download_token_expires_at).getTime() <= Date.now()) ||
      !isValidPrivateBookObjectKey(order.soft_copy_pdf_url)) {
    return NextResponse.json({ message: 'This book link is invalid or has expired. Please contact support.' }, { status: 403 });
  }

  try {
    if (_request.nextUrl.searchParams.get('download') === '1') {
      const stored = await get(order.soft_copy_pdf_url, {
        access: 'private',
        token: getPrivateBookStorageToken(),
        useCache: false,
      });
      if (!stored || stored.statusCode !== 200 || !stored.stream) {
        return NextResponse.json({ message: 'The book could not be downloaded right now.' }, { status: 503 });
      }
      return new Response(stored.stream, { status: 200, headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="Mesca-CL-book.pdf"',
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      }});
    }
    const validUntil = Date.now() + 60 * 60 * 1000;
    const delegation = await issueSignedToken({
      pathname: order.soft_copy_pdf_url,
      operations: ['get'],
      validUntil,
      token: getPrivateBookStorageToken(),
    });
    const { presignedUrl } = await presignUrl(delegation, {
      pathname: order.soft_copy_pdf_url,
      operation: 'get',
      access: 'private',
      validUntil,
    });
    // The customer's database-backed access token is checked on every request.
    // The storage URL is separately signed and expires after one hour.
    return NextResponse.redirect(presignedUrl, 302);
  } catch (error) {
    console.error('[books:secure-access] private PDF link could not be signed', error);
    return NextResponse.json({ message: 'The book could not be opened right now.' }, { status: 503 });
  }
}
