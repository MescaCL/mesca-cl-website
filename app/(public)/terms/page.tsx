import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSetting } from '@/lib/data';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const content = await getSetting('terms_of_service_content');
  return {
    title: content ? 'Terms of Service | Mesca CL' : 'Page unavailable | Mesca CL',
    robots: content ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function TermsPage() {
  const content = await getSetting('terms_of_service_content');
  if (!content?.trim()) notFound();

  const paragraphs = content.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);

  return (
    <article className="container max-w-3xl py-12 md:py-16">
      <h1 className="font-display text-3xl font-bold tracking-tight">Terms of Service</h1>
      <div className="prose prose-neutral dark:prose-invert mt-8 max-w-none">
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>
    </article>
  );
}
