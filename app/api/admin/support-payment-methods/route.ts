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
    const data = await db.prepar¶»§q«^