import { NextResponse, type NextRequest } from 'next/server';
import { getDatabase } from '@/lib/db';
import { requireAdmin, requireCsrf } from '@/lib/api-guard';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  const db = await getDatabase();
  try {
    const { searchParams } = new URL(request.url);
    const path = searchParams.get('path');
    if (searchParams.has('path')) {
      const row = path
        ? await db.prepare('SELECT COUNT(*) as count FROM page_views WHERE path = ?').get(path) as { count: number }
        : await db.prepare('SELECT COUNT(*) as count FROM page_views').get() as { count: number };
      return NextResponse.json({ count: row.count, path: path ?? '' });
    }
    const rows = await db
      .prepare('SELECT path, COUNT(*) as count FROM page_views GROUP BY path ORDER BY count DESC')
      .all() as { path: string; count: number }[];
    const result: Record<string, { count: number }> = {};
    for (const row of rows) {
      result[row.path] = { count: row.count };
    }
    return NextResponse.json(result);
  } catch (error) {
    console.error('[analytics] error', error);
    return NextResponse.json({}, { status: 500 });
  } finally {
    db.close();
  }
}

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const db = await getDatabase();
  try {
    const body = await request.json();
    const requestedPath = typeof body.path === 'string' ? body.path : request.nextUrl.pathname;
    const path = requestedPath.startsWith('/') && !requestedPath.startsWith('//')
      ? requestedPath.slice(0, 300)
      : '/';

    // Store aggregate page views only. Do not retain IP addresses or user-agent strings.
    await db.prepare(
      'INSERT INTO page_views (path, user_agent, ip_address) VALUES (?, ?, ?)'
    ).run(path, 'anonymous', 'anonymous');

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[analytics] error', error);
    return NextResponse.json({ success: false }, { status: 500 });
  } finally {
    db.close();
  }
}