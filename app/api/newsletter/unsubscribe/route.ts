import { NextRequest, NextResponse } from 'next/server';
import { getDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';

async function unsubscribe(token: string) {
  if (!/^[a-f0-9]{64}$/.test(token)) return false;
  const db = await getDatabase();
  try {
    const result = await db.prepare(`UPDATE newsletter_subscribers SET status = 'unsubscribed', unsubscribed_at = CURRENT_TIMESTAMP,
      confirmation_token = NULL WHERE unsubscribe_token = ? AND status != 'unsubscribed'`).run(token);
    return result.changes > 0;
  } finally { db.close(); }
}

export async function GET(request: NextRequest) {
  // Do not unsubscribe on GET: mail-security scanners routinely prefetch links.
  // Require an explicit click, while preserving the POST endpoint for RFC 8058 one-click unsubscribe.
  const token = request.nextUrl.searchParams.get('token') ?? '';
  if (!/^[a-f0-9]{64}$/.test(token)) {
    return NextResponse.redirect(new URL('/newsletter/unsubscribed?status=invalid', request.url));
  }

  const db = await getDatabase();
  let valid = false;
  try {
    const row = await db.prepare(`SELECT id FROM newsletter_subscribers
      WHERE unsubscribe_token = ? AND status != 'unsubscribed'`).get(token);
    valid = Boolean(row);
  } finally { db.close(); }

  if (!valid) return NextResponse.redirect(new URL('/newsletter/unsubscribed?status=invalid', request.url));

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Unsubscribe · Mesca CL</title></head><body style="font-family:Arial,sans-serif;max-width:560px;margin:12vh auto;padding:24px;line-height:1.6;color:#222"><h1>Unsubscribe from Mesca CL updates?</h1><p>Confirm below if you no longer want to receive newsletter emails.</p><form method="post" action="/api/newsletter/unsubscribe"><input type="hidden" name="token" value="${token}"><button type="submit" style="padding:12px 20px;background:#111;color:#fff;border:0;border-radius:6px;cursor:pointer">Confirm unsubscribe</button></form></body></html>`;
  return new Response(html, { status: 200, headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'private, no-store, max-age=0',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; form-action 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
  }});
}

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const token = String(form?.get('token') ?? request.nextUrl.searchParams.get('token') ?? '');
  const changed = await unsubscribe(token);
  if (request.headers.get('accept')?.includes('text/html')) {
    return NextResponse.redirect(new URL(changed ? '/newsletter/unsubscribed' : '/newsletter/unsubscribed?status=invalid', request.url));
  }
  return new Response(null, { status: changed ? 200 : 404, headers: {
    'Content-Type': 'text/plain',
    'Cache-Control': 'no-store',
  }});
}
