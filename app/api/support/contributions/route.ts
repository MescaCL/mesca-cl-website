import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { requireCsrf, getClientIp } from '@/lib/api-guard';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';
import { escapeEmailHtml, isEmailDeliveryConfigured, sendTransactionalEmail } from '@/lib/email';
import { getDatabase, generateId } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const MAX_RECEIPT_BYTES = 3 * 1024 * 1024;
const ALLOWED_RECEIPT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

function detectReceiptMime(bytes: Buffer): string | null {
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;

  let form: FormData;
  try { form = await request.formData(); } catch { return NextResponse.json({ message: 'Invalid form submission.' }, { status: 400 }); }

  // Honeypot field: quietly accept bot submission¶»§q«^