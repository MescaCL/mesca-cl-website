import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, LockKeyhole, ShieldCheck } from 'lucide-react';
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

      <section aria-labelledby="book-unlock-heading" className="relative mx-auto -mt-1 max-w-3xl overflow-hidden rounded-b-3xl border border-t-0 border-primary/20 bg-[#090611] px-6 py-9 text-center text-white shadow-[0_24px_80px_-28px_rgba(0,0,0,0.65)] sm:px-10">
        <div className="pointer-events-none absolute inset-x-0 -top-20 h-40 bg-gradient-to-b from-transparent via-violet-950/30 to-[#090611]"/>
        <div className="relative">
          <div className="mx-auto grid h-11 w-11 place-items-center rounded-2xl border border-violet-300/20 bg-violet-400/10 text-violet-200">
            <LockKeyhole size={19}/>
          </div>
          <p className="mt-4 text-[10px] font-semibold uppercase tracking-[0.2em] text-violet-200">Preview complete</p>
          <h2 id="book-unlock-heading" className="mt-2 font-display text-2xl font-semibold sm:text-3xl">{book.soft_copy_gate_heading?.trim() || 'Keep going with the complete book.'}</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-white/65">{book.soft_copy_gate_message?.trim() || 'You have reached the end of the free preview. Unlock the complete digital edition to continue reading.'}</p>
          <Link href={checkoutAvailable ? checkoutHref : `/contact?category=book_request&book=${encodeURIComponent(book.title)}`} className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-violet-300 px-7 py-3 text-xs font-bold uppercase tracking-[0.1em] text-[#171020] shadow-lg shadow-violet-950/30 transition hover:-translate-y-0.5 hover:bg-violet-200">
            {checkoutAvailable ? buttonLabel : 'Request the complete book'}
            <span aria-hidden="true">→</span>
          </Link>
          <p className="mt-4 flex items-center justify-center gap-2 text-[11px] text-white/50">
            <ShieldCheck size={13}/> {checkoutAvailable ? 'Secure order · payment verified before access' : 'Contact Mesca CL about the complete edition'}
          </p>
        </div>
      </section>
    </main>
  );
}
