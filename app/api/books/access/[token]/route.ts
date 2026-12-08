import { createHash } from 'node:crypto';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';
import { getPrivateBookStorageConfig, isValidPrivateBookObjectKey } from '@/lib/private-book-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  const { token } = await context.params;
  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return NextResponse.json({ message: 'This book link is invalid.' }, { status: 404 });
  }

  const tokenHash = createHash('sha256').update(token).digest('hex');
  const db = await getDatabase();
  let order: { status: string; order_type: string; download_token_expires_at: string | null; soft_copy_pdf_url: string | null; book_title: string } | undefined;
  try {
    order = await db.prepare(`
      SELECT o.status, o.order_type, o.download_token_expires_at, o.book_title,
        p.soft_copy_pdf_url
      FROM book_orders o
      INNER JOIN posts p ON p.id = o.book_id
      WHERE o.download_token_hash = ?
      LIMIT 1
    `).get(tokenHash) as typeof order;
  } finally {
    db.close();
  }

  if (!order || order.order_type !== 'digital' || !['paid', 'fulfilled'].includes(order.status) ||
      !order.download_token_expires_at || new Date(order.download_token_expires_at).getTime() <= Date.now() ||
      !isValidPrivateBookObjectKey(order.soft_copy_pdf_url)) {
    return NextResponse.json({ message: 'This book link is invalid or has expired. Please contact support.' }, { status: 403 });
  }

  const config = getPrivateBookStorageConfig();
  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });

  try {
    const object = await client.send(new GetObjectCommand({ Bucket: config.bucket, Key: order.soft_copy_pdf_url }));
    if (!object.Body) return NextResponse.json({ message: 'The book file is temporarily unavailable.' }, { status: 503 });

    const download = request.nextUrl.searchParams.get('download') === '1';
    const safeTitle = order.book_title.replace(/[^a-z0-9 _-]/gi, '').trim().slice(0, 100) || 'Mesca-CL-Book';
    const headers = new Headers({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${safeTitle}.pdf"`,
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'self'",
    });
    if (object.ContentLength) headers.set('Content-Length', String(object.ContentLength));
    return new Response(object.Body.transformToWebStream(), { status: 200, headers });
  } catch (error) {
    console.error('[books:secure-access] private PDF retrieval failed', error);
    return NextResponse.json({ message: 'The book could not be opened right now.' }, { status: 503 });
  } finally {
    client.destroy();
  }
}
