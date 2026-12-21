import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSetting } from '@/lib/data';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSetting('privacy_policy_content');
  return {
    title: content ? 'Privacy Policy | Mesca CL' : 'Page unavailable | Mesca CL',
    robots: content ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function PrivacyPage() {
  const content = await getSetting('privacy_policy_content');
  if (!content?.trim()) notFound();

  const paragraphs = content.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);

  return (
    <article className="container max-w-3xl py-12 md:py-16">
      <h1 className="font-display text-3xl font-bold tracking-tight">Privacy Policy</h1>
      <div className="prose prose-neutral dark:prose-invert mt-8 max-w-none">
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
        <p>For currency display, we may use the country-level location signal supplied by our hosting provider to suggest a payment currency. You can change the suggested currency before submitting a payment. The website does not display your IP address or use this country signal to determine your precise address.</p>
      </div>
    </article>
  );
}
