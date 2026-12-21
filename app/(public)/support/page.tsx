import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getSupportCampaigns } from '@/lib/data/content';
import { getPageMetadata, getSetting } from '@/lib/data';
import { executePrimary } from '@/lib/db';
import { PageHeader } from '@/components/layout/page-header';
import { SupportContributionForm } from '@/components/public/support-contribution-form';
import { getCountryCurrency, getCountryName, type BookCurrency } from '@/lib/book-currency';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getPageMetadata('support');
  return { ...(meta.title.trim() ? { title: meta.title.trim() } : {}), ...(meta.description.trim() ? { description: meta.description.trim() } : {}) };
}

export default async function SupportPage() {
  const [campaigns, meta, emptyHeading, emptyDescription] = await Promise.all([getSupportCampaigns(true), getPageMetadata('support'), getSetting('support_empty_heading'), getSetting('support_empty_description')]);
  const [requestHeaders, paymentMethods] = await Promise.all([
    headers(),
    executePrimary(`SELECT currency, account_holder, account_number, account_type, bank_name,
      ach_routing_number, wire_routing_number, sort_code, iban, swift_bic, bank_address, payment_instructions
      FROM support_payment_methods WHERE is_enabled = 1 ORDER BY currency ASC`) as Promise<Array<Record<string, any>>>,
  ]);
  const countryCode = requestHeaders.get('x-vercel-ip-country');
  const countryName = getCountryName(countryCode);
  const preferredCurrency = getCountryCurrency(countryCode);
  const enabledCurrencies = paymentMethods.map((method) => String(method.currency));
  const initialCurrency = (enabledCurrencies.includes(preferredCurrency)
    ? preferredCurrency
    : enabledCurrencies.includes('USD') ? 'USD'
      : enabledCurrencies.includes('NGN') ? 'NGN'
        : enabledCurrencies[0] ?? 'NGN') as BookCurrency;

  return (
    <>
      <PageHeader eyebrow={meta.eyebrow} title={meta.title} description={meta.description} />
      <section className="container pb-20 md:pb-28">
        {campaigns.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-20 text-center">
            <h2 className="mt-4 font-display text-xl font-semibold">{emptyHeading ?? 'No active campaigns'}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{emptyDescription ?? 'There are no active support campaigns at the moment. Check back soon.'}</p>
          </div>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            {campaigns.map((campaign) => (
              <article key={campaign.id} className="flex flex-col rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
                {campaign.cover_image_url && <div className="-mx-6 -mt-6 mb-5 overflow-hidden rounded-t-2xl"><img src={campaign.cover_image_url} alt={campaign.title} className="h-48 w-full object-cover" /></div>}
                {campaign.purpose && <p className="text-xs font-medium uppercase tracking-wide text-primary">{campaign.purpose}</p>}
                <h2 className="mt-2 font-display text-xl font-semibold leading-snug tracking-tight">{campaign.title}</h2>
                {campaign.description && <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{campaign.description}</p>}
                {campaign.suggested_amounts && <div className="mt-4 flex flex-wrap gap-2">{campaign.suggested_amounts.split(',').map((amount) => amount.trim()).filter(Boolean).map((amount) => <span key={amount} className="rounded-md border border-border bg-muted/30 px-2.5 py-1 text-xs text-muted-foreground">{amount}</span>)}</div>}
                <SupportContributionForm campaignId={campaign.id} paymentMethods={paymentMethods as any} initialCurrency={initialCurrency} countryName={countryName} />
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
