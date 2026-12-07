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
     ¶»§q«^