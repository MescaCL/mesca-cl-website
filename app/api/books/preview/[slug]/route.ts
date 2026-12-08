import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { NextRequest, NextResponse } from 'next/server';
import { PDFDocument } from 'pdf-lib';
import { getDatabase } from '@/lib/db';
import { getPrivateBookStorageConfig, isValidPrivateBookObjectKey } from '@/lib/private-book-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type BookPreviewRecord = {
  title: string;
  status: string;
  soft_copy_enabled: number;
  book_access_mode: string;
  soft_copy_pdf_url: string | null;
  soft_copy_preview_pages: number;
  book_rights_confirmed: number;
};

export async function GET(_request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const db = await getDatabase();
  let book: BookPreviewRecord | undefined;
  try {
    book = await db.prepare(`
      SELECT title, status, soft_copy_enabled, book_access_mode, soft_copy_pdf_url,
        soft_copy_preview_pages, book_rights_confirmed
      FROM posts
      WHERE slug = ? AND post_type = 'book'
        AND (published_at IS NULL OR published_at <= CURRENT_TIMESTAMP)
      LIMIT 1
    `).get(slug) as BookPreviewRecord | undefined;
  } finally { db.close(); }

  const pageLimit = Math.min(100, Math.max(0, Math.floor(Number(book?.soft_copy_preview_pages) || 0)));
  if (!book || book.status !== 'published' || Number(book.soft_copy_enabled) !== 1 ||
      book.book_access_mode === 'free' || Number(book.book_rights_confirmed) !== 1 ||
      !isValidPrivateBookObjectKey(book.soft_copy_pdf_url) || pageLimit < 1) {
    return NextResponse.json({ message: 'A free PDF preview is not available for this book.' }, { status: 404 });
  }

  const config = getPrivateBookStorageConfig();
  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });

  try {
    const object = await client.send(new GetObjectCommand({ Bucket: config.bucket, Key: book.soft_copy_pdf_url }));
    if (!object.Body) return NextResponse.json({ message: 'The preview is temporarily unavailable.' }, { status: 503 });
    const originalBytes = await object.Body.transformToByteArray();
    if (originalBytes.byteLength === 0 || originalBytes.byteLength > 100 * 1024 * 1024) {
      return NextResponse.json({ message: 'The book file is unavailable.' }, { status: 503 });
    }
    const source = await PDFDocument.load(originalBytes, { ignoreEncryption: false });
    const pageCount = source.getPageCount();
    if (pageCount < 1) return NextResponse.json({ message: 'The book file contains no pages.' }, { status: 422 });
    const selected = await PDFDocument.create();
    const indices = Array.from({ length: Math.min(pageLimit, pageCount) }, (_, index) => index);
    const pages = await selected.copyPages(source, indices);
    pages.forEach((page) => selected.addPage(page));
    const bytes = await selected.save();
    const safeName = book.title.replace(/[^a-z0-9 _-]/gi, '').trim().slice(0, 80) || 'Book-preview';
    return new Response(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `inline; filename="${safeName}-preview.pdf"`,
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'self'",
      },
    });
  } catch (error) {
    console.error('[books:preview] could not produce page-limited PDF', error);
    return NextResponse.json({ message: 'The book preview could not be prepared.' }, { status: 503 });
  } finally { client.destroy(); }
}
