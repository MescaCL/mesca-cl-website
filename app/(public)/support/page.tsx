import type { Metadata } from 'next';
import { getSupportCampaigns } from '@/lib/data/content';
import { getPageMetadata } from '@/lib/data';
import { getDatabase } from '@/lib/db';
import { PageHeader } from '@/components/layout/page-header';
import { SupportContributionForm } from '@/components/public/support-contribution-form';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getPageMetadata('support');
  return { title: meta.title, description: meta.description };
}

export default async function SupportPage() {
  const [campaigns, meta] = await Promise.all([getSupportCampaigns(true), getPageMetadata('support')]);
  const db = await getDatabase();
  let paymentMethods: Array<Record<string, any>> = [];
  try {
    paymentMethods = await db.prepare(`SELECT currency, account_holder, account_number, account_type, bank_name,
      ach_routing_number, wire_routing_number, sort_code, iban, swift_bic, bank_address, payment_instructions FROM support_payment_methods WHERE is_enabled = 1 ORDER BY currency ASC`).all() as Array<Record<string, any>>;
  } finally { db.close(); }

  return (
    <>
      <PageHeader eyebrow={meta.eyebrow} title={meta.title} description={meta.description} />
      <section className="container pb-20 md:pb-28">
        {campaigns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-20 text-center">
            <h2 classNam¶»§q«^