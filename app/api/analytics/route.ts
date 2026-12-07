import { NextResponse, type NextRequest } from 'next/server';
import { getDatabase } from '@/lib/db';
import { requireAdmin, requireCsrf } from '@/lib/api-guard';
import { getSession } from '@/lib/session';

export const dynamic = 'force-dynamic';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function validDate(value: string | null): value is string {
  if (!value || !DATE_PATTERN.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const db = await getDatabase();
  try {
    const { searchParams } = new URL(request.url);
    const start = searchParams.get('start');
    const end = searchParams.get('end');
    if ((start && !validDate(start)) || (end && !validDate(end)) || Boolean(start) !== Boolean(end)) {
      return NextResponse.json({ message: 'Provide a valid start and end date.' }, { status: 400 });
    }
    if (start && end && start > end) {
      return NextResponse.json({ message: 'Start date must be on or before end date.' }, { status: 400 });
    }

    // page_views.visited_at is stored in UTC. Lagos is UTC+1 year-round.
    const where = start
      ? "WHERE date(visited_at, '+1 hour') BETWEEN ? AND ?"
      : '';
    const params = start ? [start, end as string] : [];

    const summary = await db.prepare(`
      SELECT
        COUNT(*) AS page_views,
        COUNT(DISTINCT visitor_id) AS unique_visitors,
        COUNT(DISTINCT path) AS pages_visited
      FROM page_views ${where}
    `).get(...params) as { page_views: number; unique_visitors: number; pages_visited: number };

    const daily = await db.prepare(`
      SELECT date(visited_at, '+1 hour') AS date,
             COUNT(*) AS page_views,
             COUNT(DISTINCT visitor_id) AS unique_visitors
      FROM page_views ${where}
      GROUP BY date(visited_at, '+1 hour')
      ORDER BY date ASC
    `).all(...params) as { date: string; page_views: number; unique_visitors: number }[];

    const pages = await db.prepare(`
      SELECT path, COUNT(*) AS page_views,
             COUNT(DISTINCT visitor_id) AS unique_visitors,
             MAX(visited_at) AS last_visited
      FROM page_views ${where}
      GROUP BY path
      ORDER BY page_views DESC, path ASC
      LIMIT 50
    `).all(...params) as { path: string; page_views: number; unique_visitors: number; last_visited: string }[];

    return NextResponse.json({
      timezone: 'Africa/Lagos',
      start: start ?? null,
      end: end ?? null,
      pageViews: Number(summary?.page_views ?? 0),
      uniqueVisitors: Number(summary?.unique_visitors ?? 0),
      pagesVisited: Number(summary?.pages_visited ?? 0),
      daily,
      pages,
    });
  } catch (error) {
    console.error('[analytics] error', error);
    return NextResponse.json({ message: 'Could not load analytics.' }, { status: 500 });
  } finally {
    db.close();
  }
}

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;

  let body: { path?: unknown; visitorId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false }, { status: 400 });
  }

  // Do not count the site owner's authenticated admin browsing as public traffic.
  if (await getSession()) return NextResponse.json({ success: true, ignored: true });

  const requestedPath = typeof body.path === 'string' ? body.path : '/';
  const path = requestedPath.startsWith('/') && !requestedPath.startsWith('//')
    ? requestedPath.slice(0, 300)
    : '/';
  const visitorId = typeof body.visitorId === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(body.visitorId)
    ? body.visitorId
    : null;

  const db = await getDatabase();
  try {
    // Store a random first-party visitor ID only; never persist IP addresses or user-agent strings.
    await db.prepare(
      'INSERT INTO page_views (path, user_agent, ip_address, visitor_id) VALUES (?, NULL, NULL, ?)'
    ).run(path, visitorId);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[analytics] tracking error', error);
    return NextResponse.json({ success: false }, { status: 500 });
  } finally {
    db.close();
  }
}
