import { NextResponse } from 'next/server';
import { executePrimary } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const data = await executePrimary(`
      SELECT currency, account_holder, account_number, account_type, bank_name,
             ach_routing_number, wire_routing_number, sort_code, iban, swift_bic,
             bank_address, payment_instructions
      FROM support_payment_methods WHERE is_enabled = 1 ORDER BY currency ASC
    `);
    return NextResponse.json({ data });
  } catch (error) {
    console.error('[support:payment-methods] public list failed', error);
    return NextResponse.json({ message: 'Payment details are temporarily unavailable.' }, { status: 500 });
  }
}
