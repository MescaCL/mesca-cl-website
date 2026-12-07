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

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const safeName = sanitizeFilename(file.name);
    const timestamp = Date.now();
    const filename = `${timestamp}-${safeName}`;

    const stored = await storeUploadedFile(filename, buffer, file.type);

    const id = generateId();
    let db: Awaited<ReturnType<typeof getDatabase>> | null = null;
    try {
      db = await getDatabase();
      await db.prepare(
        `INSERT INTO media_files (id, filename, original_name, file_path, file_url, file_type, file_size, alt_text, caption, description, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id, filename, file.name, stored.storageKey, stored.url, file.type, file.size,
        (formData.get('alt_text') as string) ?? null,
        (formData.get('caption') as string) ?? null,
        (formData.get('description') as string) ?? null,
        session.userId
      );

      const row = await db.prepare('SELECT * FROM media_files WHERE id = ?').get(id) as {
        filename: string; original_name: string; file_url: string; file_type: string;
        file_size: number; alt_text: string | null; caption: string | null;
        description: string | null; uploaded_at: string;
      };

      if (!row) throw new Error('Uploaded media record could not be read back.');

      await auditLog(session.userId, 'media_upload', 'media_file', id, `Uploaded ${file.name}`, null);

      return NextResponse.json(
        {
          message: 'File uploaded.',
          media: {
            id, filename: row.filename, original_name: row.original_name,
            file_url: row.file_url, file_type: row.file_type, file_size: row.file_size,
            alt_text: row.alt_text, caption: row.caption, description: row.description,
            uploaded_at: row.uploaded_at,
          },
        },
        { status: 201 }
      );
    } catch (error) {
      // If the database connection/write fails after the remote upload, remove the orphaned blob.
      await deleteStoredFile(stored.storageKey).catch((cleanupError) => {
        console.error('[media] orphan cleanup failed', cleanupError);
      });
      throw error;
    } finally {
      db?.close();
    }
  } catch (error) {
    console.error('[media] upload failed', error);
    return NextResponse.json({ message: 'Upload failed.' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const db = await getDatabase();
  try {
    const files = await db.prepare(
      `SELECT id, filename, original_name, file_url, file_type, file_size, alt_text, caption, description, uploaded_at FROM media_files ORDER BY uploaded_at DESC LIMIT 100`
    ).all() as Array<{
      id: string; filename: string; original_name: string; file_url: string;
      file_type: string; file_size: number; alt_text: string | null;
      caption: string | null; description: string | null; uploaded_at: string;
    }>;

    return NextResponse.json({ data: files });
  } finally {
    db.close();
  }
}

export async function DELETE(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  const session = await getSession();
  if (!session) return NextResponse.json({ message: 'Authentication required.' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ message: 'Media ID required.' }, { status: 400 });

  const db = await getDatabase();
  try {
    const row = await db.prepare('SELECT * FROM media_files WHERE id = ?').get(id) as
      | { file_path: string; file_url: string } | undefined;

    if (!row) return NextResponse.json({ message: 'Media not found.' }, { status: 404 });

    // Never break a published page by deleting a file that content still references.
    // Search both dedicated image fields and rich-text/JSON fields where URLs are embedded.
    const url = row.file_url;
    if (url) {
      const references = [
        ['posts', 'cover_image_url'], ['posts', 'content'], ['posts', 'gallery_urls'],
        ['projects', 'cover_image_url'], ['projects', 'description'], ['projects', 'gallery_urls'],
        ['profiles', 'profile_image_url'],
        ['journey_milestones', 'image_url'], ['journey_milestones', 'description'],
        ['now_items', 'image_url'], ['now_items', 'description'],
        ['support_campaigns', 'cover_image_url'],
        ['homepage_sections', 'content'], ['homepage_sections', 'config'],
        ['site_settings', 'value'],
      ] as const;

      for (const [table, column] of references) {
        const found = await db.prepare(
          `SELECT 1 AS used FROM ${table} WHERE instr(COALESCE(${column}, ''), ?) > 0 LIMIT 1`
        ).get(url);
        if (found) {
          return NextResponse.json(
            { message: 'This file is still used by website content. Replace or remove it from that content before deleting it.' },
            { status: 409 }
          );
        }
      }
    }

    // Remove the library record first. If remote cleanup later fails, the result is
    // only an unreferenced orphaned blob—not a broken public image.
    await db.prepare('DELETE FROM media_files WHERE id = ?').run(id);
    await auditLog(session.userId, 'media_delete', 'media_file', id, `Deleted ${row.file_url}`, null);

    try {
      await deleteStoredFile(row.file_path);
    } catch (storageError) {
      console.error('[media] remote cleanup failed after library deletion', storageError);
      return NextResponse.json({
        message: 'Media was removed from the library, but remote storage cleanup needs attention.',
        cleanupPending: true,
      });
    }

    return NextResponse.json({ message: 'Media deleted.' });
  } finally {
    db.close();
  }
}
