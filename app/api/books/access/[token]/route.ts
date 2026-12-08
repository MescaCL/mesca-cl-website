import { createHash } from 'node:crypto';
import { GetObjectCommand, HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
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
    // Native browser PDF readers request byte ranges to load pages efficiently.
    const metadata = await client.send(new HeadObjectCommand({
      Bucket: config.bucket,
      Key: order.soft_copy_pdf_url,
    }));
    const size = Number(metadata.ContentLength ?? 0);
    if (!Number.isSafeInteger(size) || size <= 0) {
      return NextResponse.json({ message: 'The book file is temporarily unavailable.' }, { status: 503 });
    }

    const rangeHeader = request.headers.get('range');
    let requestedRange: { start: number; end: number } | null = null;
    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
      if (!match || (!match[1] && !match[2])) {
        return new Response(null, { status: 416, headers: {
          'Accept-Ranges': 'bytes', 'Content-Range': `bytes */${size}`,
          'Cache-Control': 'private, no-store, max-age=0',
        }});
      }
      let start: number;
      let end: number;
      if (!match[1]) {
        const suffix = Number(match[2]);
        if (!Number.isSafeInteger(suffix) || suffix <= 0) {
          return new Response(null, { status: 416, headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes */${size}` }});
        }
        start = Math.max(size - suffix, 0);
        end = size - 1;
      } else {
        start = Number(match[1]);
        end = match[2] ? Number(match[2]) : size - 1;
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || start >= size) {
          return new Response(null, { status: 416, headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes */${size}` }});
        }
        end = Math.min(end, size - 1);
      }
      requestedRange = { start, end };
    }

    const object = await client.send(new GetObjectCommand({
      Bucket: config.bucket,
      Key: order.soft_copy_pdf_url,
      ...(requestedRange ? { Range: `bytes=${requestedRange.start}-${requestedRange.end}` } : {}),
    }));
    if (!object.Body) return NextResponse.json({ message: 'The book file is temporarily unavailable.' }, { status: 503 });

    const download = request.nextUrl.searchParams.get('download') === '1';
    const safeTitle = order.book_title.replace(/[^a-z0-9 _-]/gi, '').trim().slice(0, 100) || 'Mesca-CL-Book';
    const headers = new Headers({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${safeTitle}.pdf"`,
      'Cache-Control': 'private, no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'bytes',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'self'",
    });
    if (requestedRange) {
      headers.set('Content-Range', object.ContentRange ?? `bytes ${requestedRange.start}-${requestedRange.end}/${size}`);
    }
    headers.set('Content-Length', String(object.ContentLength ?? (requestedRange
      ? requestedRange.end - requestedRange.start + 1
      : size)));
    return new Response(object.Body.transformToWebStream(), {
      status: requestedRange ? 206 : 200,
      headers,
    });
  } catch (error) {
    console.error('[books:secure-access] private PDF retrieval failed', error);
    return NextResponse.json({ message: 'The book could not be opened right now.' }, { status: 503 });
  } finally {
    client.destroy();
  }
}
