import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, PackageCheck } from 'lucide-react';
import { getPostBySlug } from '@/lib/data/content';
import { PhysicalBookRequestForm } from '@/components/public/physical-book-request-form';

export const dynamic = 'force-dynamic';

export default async function PhysicalBookRequestPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const book = await getPostBySlug(slug);
  if (!book || book.post_type !== 'book') notFound();

  return (
    <main className="container max-w-3xl py-10 md:py-16">
      <Link href={`/books/${book.slug}`} className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:text-primary"><ArrowLeft size={14}/>Back to the book</Link>
      <header className="my-8">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Physical book request</p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Request your hard copy.</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">Tell us where you would like the book delivered and how to reach you. We will contact you to confirm availability, the book price, delivery cost and payment arrangements before you pay.</p>
      </header>
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-border bg-muted/30 p-4 text-sm leading-6 text-muted-foreground">
        <PackageCheck className="mt-0.5 shrink-0 text-primary" size={18}/>
        <p><strong className="text-foreground">This is an order request, not a confirmed purchase.</strong> No payment is collected on this page. Your order is confirmed only after we contact you and agree on the total cost and delivery.</p>
      </div>
      <PhysicalBookRequestForm bookId={book.id} bookTitle={book.title}/>
    </main>
  );
}
