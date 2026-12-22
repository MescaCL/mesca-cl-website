import { get } from '@vercel/blob';
import sharp from 'sharp';
import { NextRequest, NextResponse } from 'next/server';
import { createPdfPagePreview } from '@/lib/pdf-page-preview';
import { getDatabase } from '@/lib/db';
import { getPrivateBookStorageToken, isValidPrivateBookObjectKey } from '@/lib/private-book-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type BookPreviewRecord = {
  title: string;
  soft_copy_price_ngn: number;
  status: string;
  soft_copy_enabled: number;
  book_access_mode: string;
  soft_copy_pdf_url: string | null;
  soft_copy_preview_pages: number;
  soft_copy_gate_heading: string | null;
  soft_copy_gate_message: string | null;
  soft_copy_gate_button: string | null;
  book_rights_confirmed: number;
};

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string; page: string }> },
) {
  const { slug, page } = await context.params;
  const pageNumber = Number(page);
  if (!Number.isSafeInteger(pageNumber) || pageNumber < 1 || pageNumber > 100) {
    return NextResponse.json({ message: 'Page not found.' }, { status: 404 });
  }

  const db = await getDatabase();
  let book: BookPreviewRecord | undefined;
  try {
    book = await db.prepare(`
      SELECT title, soft_copy_price_ngn, status, soft_copy_enabled, book_access_mode, soft_copy_pdf_url,
        soft_copy_preview_pages, soft_copy_gate_heading, soft_copy_gate_message,
        soft_copy_gate_button, book_rights_confirmed
      FROM posts
      WHERE slug = ? AND post_type = 'book'
        AND (published_at IS NULL OR published_at <= CURRENT_TIMESTAMP)
      LIMIT 1
    `).get(slug) as BookPreviewRecord | undefined;
  } finally {
    db.close();
  }

  const pageLimit = Math.min(100, Math.max(0, Math.floor(Number(book?.soft_copy_preview_pages) || 0)));
  if (
    !book ||
    book.status !== 'published' ||
    Number(book.soft_copy_enabled) !== 1 ||
    book.book_access_mode === 'free' ||
    Number(book.book_rights_confirmed) !== 1 ||
    !isValidPrivateBookObjectKey(book.soft_copy_pdf_url) ||
    pageLimit < 1 ||
    pageNumber > pageLimit
  ) {
    return NextResponse.json({ message: 'This preview page is unavailable.' }, { status: 404 });
  }

  try {
    const stored = await get(book.soft_copy_pdf_url, {
      access: 'private',
      token: getPrivateBookStorageToken(),
      useCache: false,
    });
    if (!stored || stored.statusCode !== 200 || !stored.stream) {
      return NextResponse.json({ message: 'The preview is temporarily unavailable.' }, { status: 503 });
    }
    const originalBytes = Buffer.from(await new Response(stored.stream).arrayBuffer());
    if (originalBytes.byteLength === 0 || originalBytes.byteLength > 100 * 1024 * 1024) {
      return NextResponse.json({ message: 'The book file is unavailable.' }, { status: 503 });
    }

    const preview = await createPdfPagePreview(originalBytes, pageLimit, {
      heading: book.soft_copy_gate_heading,
      message: book.soft_copy_gate_message,
      buttonLabel: book.soft_copy_gate_button,
      priceNgn: Number(book.soft_copy_price_ngn),
      purchaseUrl: `${process.env.NEXT_PUBLIC_SITE_URL || 'https://mescacl.online'}/books/${encodeURIComponent(slug)}/order`,
    });
    const image = await sharp(Buffer.from(preview.bytes), { page: pageNumber - 1, density: 115 })
      .resize({ width: 1400, withoutEnlargement: true })
      .webp({ quality: 84, effort: 4 })
      .toBuffer();

    return new Response(new Uint8Array(image), {
      status: 200,
      headers: {
        'Content-Type': 'image/webp',
        'Content-Length': String(image.byteLength),
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'self'",
      },
    });
  } catch (error) {
    console.error('[books:preview-image] could not render page image', { slug, pageNumber, error });
    return NextResponse.json({ message: 'This preview page could not be rendered right now.' }, { status: 503 });
  }
}
