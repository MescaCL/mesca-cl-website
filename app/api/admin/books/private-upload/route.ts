import { NextResponse, type NextRequest } from 'next/server';
import { issueSignedToken, presignUrl, get } from '@vercel/blob';
import { PDFDocument } from 'pdf-lib';
import { z } from 'zod';
import { requireAdmin, requireCsrf } from '@/lib/api-guard';
import { getSession } from '@/lib/session';
import {
  createPrivateBookObjectKey,
  getPrivateBookStorageToken,
  isValidPrivateBookObjectKey,
} from '@/lib/private-book-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_PDF_BYTES = 100 * 1024 * 1024;
const SIGNED_UPLOAD_TTL_MS = 10 * 60 * 1000;

const requestSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('sign'),
    filename: z.string().min(1).max(180),
    size: z.number().int().positive().max(MAX_PDF_BYTES),
    contentType: z.literal('application/pdf'),
  }),
  z.object({
    action: z.literal('verify'),
    objectKey: z.string().refine(isValidPrivateBookObjectKey, 'Invalid private book object key.'),
    size: z.number().int().positive().max(MAX_PDF_BYTES),
  }),
]);

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  const session = await getSession();
  if (!session || session.role !== 'admin') {
    return NextResponse.json({ message: 'Authentication required.' }, { status: 401 });
  }

  try {
    const parsed = requestSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ message: parsed.error.issues[0]?.message ?? 'Invalid upload request.' }, { status: 400 });
    }

    const token = getPrivateBookStorageToken();

    if (parsed.data.action === 'sign') {
      const objectKey = createPrivateBookObjectKey();
      const validUntil = Date.now() + SIGNED_UPLOAD_TTL_MS;
      const delegation = await issueSignedToken({
        pathname: objectKey,
        operations: ['put'],
        validUntil,
        allowedContentTypes: ['application/pdf'],
        maximumSizeInBytes: MAX_PDF_BYTES,
        token,
      });
      const { presignedUrl } = await presignUrl(delegation, {
        pathname: objectKey,
        operation: 'put',
        access: 'private',
        validUntil,
        allowedContentTypes: ['application/pdf'],
        maximumSizeInBytes: MAX_PDF_BYTES,
        addRandomSuffix: false,
        allowOverwrite: false,
      });
      return NextResponse.json({
        uploadUrl: presignedUrl,
        objectKey,
        expiresIn: SIGNED_UPLOAD_TTL_MS / 1000,
        headers: { 'Content-Type': 'application/pdf' },
      });
    }

    const result = await get(parsed.data.objectKey, { access: 'private', token, useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream ||
        Number(result.blob.size ?? 0) !== parsed.data.size ||
        result.blob.contentType !== 'application/pdf') {
      return NextResponse.json({ message: 'Uploaded PDF could not be verified. Please try again.' }, { status: 422 });
    }

    const bytes = Buffer.from(await new Response(result.stream).arrayBuffer());
    if (bytes.length !== parsed.data.size || bytes.length > MAX_PDF_BYTES || bytes.subarray(0, 5).toString('ascii') !== '%PDF-') {
      return NextResponse.json({ message: 'Uploaded PDF could not be verified. Please try again.' }, { status: 422 });
    }
    const pdf = await PDFDocument.load(bytes, { ignoreEncryption: false });
    const pageCount = pdf.getPageCount();
    if (pageCount < 1) return NextResponse.json({ message: 'The uploaded PDF has no readable pages.' }, { status: 422 });

    return NextResponse.json({
      message: 'Private PDF uploaded, parsed and verified.',
      objectKey: parsed.data.objectKey,
      size: bytes.length,
      pageCount,
    });
  } catch (error) {
    console.error('[books:private-upload] failed', error);
    const message = error instanceof Error && error.message.includes('BLOB_READ_WRITE_TOKEN')
      ? 'Private book storage is not configured yet. The private storage connection needs to be completed.'
      : 'Private PDF upload could not be completed. Check the private storage connection and try again.';
    return NextResponse.json({ message }, { status: 503 });
  }
}
