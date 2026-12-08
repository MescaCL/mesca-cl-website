import { NextResponse, type NextRequest } from 'next/server';
import { GetObjectCommand, HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { PDFDocument } from 'pdf-lib';
import { z } from 'zod';
import { requireAdmin, requireCsrf } from '@/lib/api-guard';
import { getSession } from '@/lib/session';
import {
  createPrivateBookObjectKey,
  createPrivateBookUploadUrl,
  getPrivateBookStorageConfig,
  isValidPrivateBookObjectKey,
} from '@/lib/private-book-storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_PDF_BYTES = 100 * 1024 * 1024;

function getR2Client() {
  const config = getPrivateBookStorageConfig();
  return {
    config,
    client: new S3Client({
      region: 'auto',
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    }),
  };
}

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

    if (parsed.data.action === 'sign') {
      const objectKey = createPrivateBookObjectKey();
      const uploadUrl = createPrivateBookUploadUrl(objectKey, 600);
      return NextResponse.json({
        uploadUrl,
        objectKey,
        expiresIn: 600,
        headers: { 'Content-Type': 'application/pdf' },
      });
    }

    const { config, client } = getR2Client();
    try {
      const object = await client.send(new HeadObjectCommand({
        Bucket: config.bucket,
        Key: parsed.data.objectKey,
      }));
      if (Number(object.ContentLength ?? 0) !== parsed.data.size || object.ContentType !== 'application/pdf') {
        return NextResponse.json({ message: 'Uploaded PDF could not be verified. Please try again.' }, { status: 422 });
      }
      const file = await client.send(new GetObjectCommand({
        Bucket: config.bucket,
        Key: parsed.data.objectKey,
      }));
      if (!file.Body) return NextResponse.json({ message: 'Uploaded PDF could not be read. Please try again.' }, { status: 422 });
      const bytes = await file.Body.transformToByteArray();
      const pdf = await PDFDocument.load(bytes, { ignoreEncryption: false });
      const pageCount = pdf.getPageCount();
      if (pageCount < 1) return NextResponse.json({ message: 'The uploaded PDF has no readable pages.' }, { status: 422 });
      return NextResponse.json({
        message: 'Private PDF uploaded, parsed and verified.',
        objectKey: parsed.data.objectKey,
        size: object.ContentLength,
        pageCount,
      });
    } finally {
      client.destroy();
    }
  } catch (error) {
    console.error('[books:private-upload] failed', error);
    const message = error instanceof Error && error.message.includes('R2_PRIVATE_BUCKET_NAME')
      ? 'Private book storage is not configured yet. Set up the dedicated private R2 bucket first.'
      : 'Private PDF upload could not be completed. Check the private storage configuration and try again.';
    return NextResponse.json({ message }, { status: 503 });
  }
}
