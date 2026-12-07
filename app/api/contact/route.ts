import { NextResponse, type NextRequest } from 'next/server';
import { contactSchema } from '@/lib/validations';
import { createContactSubmission, countRecentSubmissions } from '@/lib/data/content';
import { requireCsrf } from '@/lib/api-guard';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';
import { escapeEmailHtml, isEmailDeliveryConfigured, sendTransactionalEmail } from '@/lib/email';

export const dynamic = 'force-dynamic';

const RATE_LIMIT_WINDOW_MINUTES = 60;
const RATE_LIMIT_MAX = 5;

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return request.headers.get('x-real-ip') ?? 'unknown';
}

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: 'Invalid request body. Expected JSON.' },
      { status: 400 }
    );
  }

  const parsed = contactSchema.safeParse(body);

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.issues.forEach((issue) => {
      const field = issue.path[0];
      if (typeof field === 'string' && !fieldErrors[field]) {
        fieldErrors[field] = issue.message;
      }
    });

    return NextResponse.json(
      { message: 'Please correct the highlighted fields.', errors: ¶»§q«^