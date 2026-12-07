import Link from 'next/link';
export const dynamic = 'force-dynamic';
export default function NewsletterUnsubscribedPage() {
  return <main className="container max-w-2xl py-24 text-center"><h1 className="font-display text-3xl font-bold">You’ve been unsubscribed.</h1><p className="mt-4 text-muted-foreground">You won’t receive further Mesca CL newsletter updates at this address.</p><Link href="/" className="mt-8 inline-flex rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Back to home</Link></main>;
}
