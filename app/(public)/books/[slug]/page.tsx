import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { BookUnlockGate } from '@/components/public/book-unlock-gate';
import { notFound } from 'next/navigation';
import { getPostBySlug } from '@/lib/data/content';
import { isBookCommerceEnabled } from '@/lib/book-commerce-config';

export const dynamic = 'force-dynamic';

interface PageProps { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const book = await getPostBySlug(slug);
  if (!book || book.post_type !== 'book') return { title: 'Book not found' };
  return {
    title: book.seo_title ?? book.title,
    description: book.seo_description ?? book.excerpt ?? undefined,
    openGraph: {
      title: book.seo_title ?? book.title,
      description: book.seo_description ?? book.excerpt ?? undefined,
      images: book.cover_image_url ? [book.cover_image_url] : undefined,
    },
  };
}

export default async function BookDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const book = await getPostBySlug(slug);
  if (!book || book.post_type !== 'book') notFound();

  const previewEnabled = Number(book.soft_copy_enabled) === 1 &&
    book.book_access_mode !== 'free' &&
    Number(book.book_rights_confirmed) === 1 &&
    Boolean(book.soft_copy_pdf_url) &&
    Number(book.soft_copy_preview_pages) > 0;
  if (!previewEnabled) notFound();

  const checkoutAvailable = isBookCommerceEnabled() &&
    Number(book.soft_copy_price_ngn) > 0;
  const checkoutHref = `/books/${encodeURIComponent(book.slug)}/order`;
  const buttonLabel = book.soft_copy_gate_button?.trim() || 'Unlock the complete book';

  return (
    <main className="container max-w-5xl py-8 md:py-12">
      <Link href="/books" className="mb-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground transition-colors hover:text-primary">
        <ArrowLeft size={14}/> Back to the bookshelf
      </Link>
      <header className="mb-6 max-w-3xl">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Free reading preview</p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-4xl">{book.title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Read the opening {book.soft_copy_preview_pages} pages. The complete edition is available below.</p>
      </header>

      <section aria-label={`${book.title} PDF preview`} className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
        <iframe
          title={`${book.title} free PDF preview`}
          src={`/api/books/preview/${encodeURIComponent(book.slug)}#toolbar=0&navpanes=0&scrollbar=0&view=FitH`}
          className="block h-[88vh] min-h-[680px] w-full bg-white"
          loading="eager"
        />
      </section>

      <BookUnlockGate
        heading={book.soft_copy_gate_heading?.trim() || 'Keep going with the complete book.'}
        message={book.soft_copy_gate_message?.trim() || 'You have reached the end of the free preview. Unlock the complete digital edition to continue reading.'}
        buttonLabel={checkoutAvailable ? buttonLabel : 'Request the complete book'}
        href={checkoutAvailable ? checkoutHref : `/contact?category=book_request&book=${encodeURIComponent(book.title)}`}
        checkoutAvailable={checkoutAvailable}
      />
    </main>
  );
}
