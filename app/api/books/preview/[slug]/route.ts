import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// PDF delivery is intentionally disabled. Public previews are now rendered as
// individual page images so the browser never receives a downloadable PDF.
export async function GET() {
  return NextResponse.json(
    { message: 'PDF downloads are disabled for public previews. Open the book page to read the protected preview.' },
    { status: 410, headers: { 'Cache-Control': 'no-store' } },
  );
}
