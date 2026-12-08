import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export function GET() {
  return NextResponse.json(
    { status: 'ok', service: 'mesca-cl-website' },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
