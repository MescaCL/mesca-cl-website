import { NextResponse, type NextRequest } from 'next/server';
import { getDatabase, generateId } from '@/lib/db/index';
import { requireAdmin, requireCsrf } from '@/lib/api-guard';
import { getSession } from '@/lib/session';
import { auditLog } from '@/lib/auth';
import { storeUploadedFile, deleteStoredFile, sanitizeFilename } from '@/lib/media-storage';

export const dynamic = 'force-dynamic';

// Vercel server-upload requests are capped at 4.5 MB; leave headroom for multipart overhead.
const MAX_FILE_SIZE = 4 * 1024 * 1024;
const ALLOWED_TYPES = [
  'image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif',
  'video/mp4', 'video/webm', 'video/ogg',
];

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  const session = await getSession();
  if (!session) return NextResponse.json({ message: 'Authentication required.' }, { status: 401 });


  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    if (!file) return NextResponse.json({ message: 'No file provided.' }, { status: 400 });
    if (file.size > MAX_FILE_SIZE) return NextResponse.json({ message: 'File too large (max 4 MB).' }, { status: 400 });
    if (!ALLOWED_TYPES.includes(file.type)) return NextResponse.json({ message: 'Unsupported file type.' }, { status: 400 });

    const bytes = await f¶»§q«^