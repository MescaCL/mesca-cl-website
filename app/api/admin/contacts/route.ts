import { NextResponse, type NextRequest } from 'next/server';
import { requireAdmin, getClientIp, requireCsrf } from '@/lib/api-guard';
import { auditLog } from '@/lib/auth';
import { getSession } from '@/lib/session';
import {
  getContactSubmissions,
  updateContactSubmissionStatus,
  deleteContactSubmission,
} from '@/lib/data/content';

export const dynamic = 'force-dynamic';

const VALID_STATUSES = ['new', 'read', 'replied', 'archived'];

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const status = request.nextUrl.searchParams.get('status') ?? undefined;

  try {
    return NextResponse.json({ data: await getContactSubmissions(status) });
  } catch (error) {
    console.error('[admin:contacts] list failed', error);
    return NextResponse.json({ message: 'Could not load messages.' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  let body: { id?: string; status?: string };

  try {
    body = (await request.json()) as { id?: string; status?: string };
  } catch {
    return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 });
  }

  if (!body.id || !body.status || !VALID_STATUSES.includes(body.status)) {
    return NextResponse.json({ message: 'A valid id and status ar¶»§q«^