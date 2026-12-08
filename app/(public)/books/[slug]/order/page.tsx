import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { getPostBySlug } from '@/lib/data/content';
import { executePrimary } from '@/lib/db';
import { BookOrderForm } from '@/components/public/book-order-form';
import { isBookCommerceEnabled } from '@/lib/book-commerce-config';

export const dynamic = 'force-dynamic';

export default async function BookOrderPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!isBookCommerceEnabled()) notFound();
  const book = await getPostBySlug(slug);
  if (!book || book.post_type !== 'book' || Number(book.soft_copy_enabled) !== 1 ||
      book.book_access_mode === 'free' || Number(book.soft_copy_price_ngn) <= 0 ||
      !book.soft_copy_pdf_url || Number(book.book_rights_confirmed) !== 1) notFound();

  const rows = await executePrimary(`
    SELECT bank_name, account_holder, account_number, payment_instructions
    FROM support_payment_methods WHERE currency = 'NGN' AND is_enabled = 1 LIMIT 1
  `) as Array<{ bank_name: string | null; account_holder: string | null; account_number: string | null; payment_instructions: string | null }>;

  return (
    <main className="container max-w-3xl py-10 md:py-16">
      <Link href={`/books/${book.slug}#book-preview`} className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground hover:text-primary"><ArrowLeft size={14}/>Back to the book</Link>
      <header className="my-8">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Complete your digital-book order</p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight sm:text-4xl">Make this book yours.</h1>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">A few details, a simple bank transfer, and once your payment is verified, your complete book will be unlocked in your personal online reader.</p>
      </header>
      <BookOrderForm bookId={book.id} bookTitle={book.title} priceNgn={Number(book.soft_copy_price_ngn)} payment={rows[0] ?? null}/>
      <p className="mt-6 flex items-start justify-center gap-2 text-center text-xs leading-5 text-muted-foreground"><ShieldCheck size={15} className="mt-0.5 shrink-0"/>Your payment is checked manually. A receipt alone never unlocks a book.</p>
    </main>
  );
}
