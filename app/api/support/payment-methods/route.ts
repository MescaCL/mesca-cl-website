import { NextResponse } from 'next/server';
import { executePrimary, getDatabaseUrl } from '@/lib/db';

export const dynamic = 'force-dynamic';

let hasLoggedDatabaseReadDiagnostics = false;

export async function GET() {
  try {
    const data = await executePrimary(`
      SELECT currency, account_holder, account_number, account_type, bank_name,
             ach_routing_number, wire_routing_number, sort_code, iban, swift_bic,
             bank_address, payment_instructions
      FROM support_payment_methods WHERE is_enabled = 1 ORDER BY currency ASC
    `);
    if (!hasLoggedDatabaseReadDiagnostics) {
      const rows = data as Array<{ currency: string; payment_instructions?: string | null }>;
      let databaseTarget = 'unknown';
      try { databaseTarget = new URL(getDatabaseUrl()).host; } catch { /* local database */ }
      console.info('[support:payment-methods] Runtime read diagnostics', {
        databaseTarget,
        currencies: rows.map((row) => row.currency),
        cleanedInstructions: rows.filter((row) => String(row.payment_instructions ?? '').includes('I will check the receiving account')).map((row) => row.currency),
      });
      hasLoggedDatabaseReadDiagnostics = true;
    }
    return NextResponse.json({ data });
  } catch (error) {
    console.error('[support:payment-methods] public list failed', error);
    return NextResponse.json({ message: 'Payment details are temporarily unavailable.' }, { status: 500 });
  }
}
