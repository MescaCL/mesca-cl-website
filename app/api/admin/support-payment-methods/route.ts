import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin, requireCsrf, getClientIp } from '@/lib/api-guard';
import { auditLog } from '@/lib/auth';
import { getSession } from '@/lib/session';
import { getDatabase, generateId } from '@/lib/db';

export const dynamic = 'force-dynamic';

const schema = z.object({
  currency: z.enum(['NGN', 'USD', 'GBP', 'EUR']),
  account_holder: z.string().max(160).nullable().optional(),
  account_number: z.string().max(80).nullable().optional(),
  account_type: z.string().max(80).nullable().optional(),
  bank_name: z.string().max(160).nullable().optional(),
  ach_routing_number: z.string().max(80).nullable().optional(),
  wire_routing_number: z.string().max(80).nullable().optional(),
  sort_code: z.string().max(40).nullable().optional(),
  iban: z.string().max(100).nullable().optional(),
  swift_bic: z.string().max(40).nullable().optional(),
  bank_address: z.string().max(500).nullable().optional(),
  payment_instructions: z.string().max(1000).nullable().optional(),
  is_enabled: z.boolean().optional(),
});

const fields = ['account_holder','account_number','account_type','bank_name','ach_routing_number','wire_routing_number','sort_code','iban','swift_bic','bank_address','payment_instructions'] as const;

export async function GET() {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  const db = await getDatabase();
  try {
    const data = await db.prepare('SELECT * FROM support_payment_methods ORDER BY currency ASC').all();
    return NextResponse.json({ data });
  } catch (error) {
    console.error('[admin:support-payment-methods] list failed', error);
    return NextResponse.json({ message: 'Could not load payment methods.' }, { status: 500 });
  } finally { db.close(); }
}

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ message: 'Invalid request body.' }, { status: 400 }); }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ message: 'Please check the payment details.' }, { status: 422 });
  const data = parsed.data;
  if (data.is_enabled) {
    if (!data.account_holder?.trim() || !data.bank_name?.trim()) {
      return NextResponse.json({ message: 'To publish this currency, enter the account holder and bank name.' }, { status: 422 });
    }
    if (data.currency === 'NGN' && !data.account_number?.trim()) {
      return NextResponse.json({ message: 'Enter the Nigerian account number before publishing NGN.' }, { status: 422 });
    }
    if (data.currency === 'USD' && !(data.account_number?.trim() && (data.ach_routing_number?.trim() || data.wire_routing_number?.trim() || data.swift_bic?.trim()))) {
      return NextResponse.json({ message: 'USD needs an account number and at least one applicable ACH, wire or SWIFT/BIC routing detail.' }, { status: 422 });
    }
    if (data.currency === 'GBP' && !(data.iban?.trim() || (data.account_number?.trim() && data.sort_code?.trim()))) {
      return NextResponse.json({ message: 'GBP needs an IBAN or both an account number and sort code.' }, { status: 422 });
    }
    if (data.currency === 'EUR' && !data.iban?.trim()) {
      return NextResponse.json({ message: 'Enter the euro account IBAN before publishing EUR.' }, { status: 422 });
    }
  }
  const db = await getDatabase();
  try {
    const existing = await db.prepare('SELECT id FROM support_payment_methods WHERE currency = ?').get(data.currency) as { id: string } | undefined;
    const id = existing?.id ?? generateId();
    const columns = ['currency', ...fields, 'is_enabled'];
    const values = [data.currency, ...fields.map((field) => data[field] ?? null), data.is_enabled ? 1 : 0];
    await db.prepare(`INSERT INTO support_payment_methods (id, ${columns.join(', ')}) VALUES (?, ${columns.map(() => '?').join(', ')})
      ON CONFLICT(currency) DO UPDATE SET ${columns.slice(1).map((column) => `${column} = excluded.${column}`).join(', ')}, updated_at = CURRENT_TIMESTAMP`)
      .run(id, ...values);
    await auditLog((await getSession())?.userId ?? null, existing ? 'update' : 'create', 'support_payment_method', id, data.currency, getClientIp(request));
    return NextResponse.json({ message: 'Payment method saved.', id });
  } catch (error) {
    console.error('[admin:support-payment-methods] save failed', error);
    return NextResponse.json({ message: 'Could not save payment method.' }, { status: 500 });
  } finally { db.close(); }
}

export async function DELETE(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  const currency = request.nextUrl.searchParams.get('currency');
  if (!currency || !['NGN','USD','GBP','EUR'].includes(currency)) return NextResponse.json({ message: 'Invalid currency.' }, { status: 400 });
  const db = await getDatabase();
  try {
    const result = await db.prepare('DELETE FROM support_payment_methods WHERE currency = ?').run(currency);
    if (!result.changes) return NextResponse.json({ message: 'Payment method not found.' }, { status: 404 });
    await auditLog((await getSession())?.userId ?? null, 'delete', 'support_payment_method', currency, currency, getClientIp(request));
    return NextResponse.json({ message: 'Payment method deleted.' });
  } catch (error) {
    console.error('[admin:support-payment-methods] delete failed', error);
    return NextResponse.json({ message: 'Could not delete payment method.' }, { status: 500 });
  } finally { db.close(); }
}
