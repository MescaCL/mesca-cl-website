import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { BookPagePreview } from '@/components/public/book-page-preview';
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
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Explore the opening {book.soft_copy_preview_pages} pages. The rest of the book stays locked until you choose to unlock the complete edition.</p>
      </header>

      {book.cover_image_url && (
        <section className="mb-7 flex flex-col items-center gap-5 rounded-2xl border border-border bg-card p-5 sm:flex-row sm:items-center sm:p-6">
          <img src={book.cover_image_url} alt={book.title + ' book cover'} className="w-36 shrink-0 rounded-lg object-cover shadow-xl sm:w-40" />
          <div className="max-w-xl text-center sm:text-left">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">The book you are previewing</p>
            <h2 className="mt-2 font-display text-xl font-semibold">{book.title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">This is the cover of the complete edition. You can read the free preview below before deciding to unlock the full book.</p>
          </div>
        </section>
      )}

      <section aria-label="How to get the complete book" className="mb-5 rounded-2xl border border-primary/20 bg-primary/5 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><LockKeyhole size={17}/></div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">Want the complete book?</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Turn the pages at your own pace. The final preview page reveals what you have yet to discover, and you can unlock the complete edition whenever you are ready.</p>
          </div>
        </div>
      </section>

      <BookPagePreview
        title={book.title}
        slug={book.slug}
        pageCount={Number(book.soft_copy_preview_pages)}
        checkoutHref={checkoutAvailable ? checkoutHref : `/contact?category=book_request&book=${encodeURIComponent(book.title)}`}
        checkoutAvailable={checkoutAvailable}
        buttonLabel={checkoutAvailable ? buttonLabel : 'Request the complete book'}
        heading={book.soft_copy_gate_heading?.trim() || 'You’ve only seen the beginning.'}
        message={book.soft_copy_gate_message?.trim() || 'The ideas that make this book worth keeping are still ahead. Unlock the complete edition to discover every remaining chapter, the deeper lessons and practical insights—and return to the full book whenever you need it.'}
      />

      <BookUnlockGate
        heading={book.soft_copy_gate_heading?.trim() || 'You’ve only seen the beginning.'}
        message={book.soft_copy_gate_message?.trim() || 'The ideas that make this book worth keeping are still ahead. Unlock the complete edition to discover every remaining chapter, the deeper lessons and practical insights—and return to the full book whenever you need it.'}
        buttonLabel={checkoutAvailable ? buttonLabel : 'Request the complete book'}
        href={checkoutAvailable ? checkoutHref : `/contact?category=book_request&book=${encodeURIComponent(book.title)}`}
        checkoutAvailable={checkoutAvailable}
      />
    </main>
  );
}
