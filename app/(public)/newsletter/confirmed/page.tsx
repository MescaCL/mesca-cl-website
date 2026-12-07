import Link from 'next/link';
export const dynamic = 'force-dynamic';
export default async function NewsletterConfirmedPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const invalid = status === 'invalid' || searchParams.status === 'error';
  return <main className="container max-w-2xl py-24 text-center"><h1 className="font-display text-3xl font-bold">{invalid ? 'Confirmation link unavailable' : 'You’re on the list.'}</h1><p className="mt-4 text-muted-foreground">{invalid ? 'This link may have expired or already been used. You can subscribe again from the website.' : 'Your email is confirmed. I’ll send you updates when there is new writing, a project update or a milestone worth sharing.'}</p><Link href="/" className="mt-8 inline-flex rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Back to home</Link></main>;
}
