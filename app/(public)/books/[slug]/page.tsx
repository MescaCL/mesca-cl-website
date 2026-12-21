import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Calendar, Clock, BookOpen } from 'lucide-react';
import { format } from 'date-fns';
import { BookPreviewGate } from '@/components/public/book-preview-gate';
import { Gallery, parseGalleryUrls } from '@/components/public/gallery';
import { getPostBySlug, getPosts } from '@/lib/data/content';
import { isBookCommerceEnabled, isPrivateBookStorageConfigured } from '@/lib/book-commerce-config';
import { executePrimary } from '@/lib/db';
import { getCountryCurrency, getNgnExchangeRate, type BookCurrency } from '@/lib/book-currency';

export const dynamic = 'force-dynamic';
interface PageProps { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const book = await getPostBySlug(slug);
  if (!book || book.post_type !== 'book') return { title: 'Book not found' };
  return { title: book.seo_title ?? book.title, description: book.seo_description ?? book.excerpt ?? undefined, openGraph: { title: book.seo_title ?? book.title, description: book.seo_description ?? book.excerpt ?? undefined, images: book.cover_image_url ? [book.cover_image_url] : undefined } };
}

export default async function BookDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const book = await getPostBySlug(slug);
  if (!book || book.post_type !== 'book') notFound();
  const baseCheckoutAvailable = isBookCommerceEnabled() && Number(book.soft_copy_enabled) === 1 && book.book_access_mode !== 'free' && Number(book.soft_copy_price_ngn) > 0 && !!book.soft_copy_pdf_url && Number(book.book_rights_confirmed) === 1;
  let checkoutAvailable = false;
  let displayPrice = '';
  if (baseCheckoutAvailable) {
    const requestHeaders = await headers();
    const preferred = getCountryCurrency(requestHeaders.get('x-vercel-ip-country'));
    const methods = await executePrimary(`SELECT currency FROM support_payment_methods WHERE is_enabled = 1 ORDER BY currency ASC`) as Array<{ currency: string }>;
    const available = methods.map((method) => method.currency).filter((currency): currency is BookCurrency => ['NGN', 'USD', 'GBP', 'EUR'].includes(currency));
    checkoutAvailable = available.length > 0;
    if (checkoutAvailable) {
      const currency = (available.includes(preferred) ? preferred : available.includes('USD') ? 'USD' : available.includes('NGN') ? 'NGN' : available[0]) as BookCurrency;
      try {
        const rate = await getNgnExchangeRate(currency);
        displayPrice = new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: currency === 'NGN' ? 0 : 2 }).format(Number(book.soft_copy_price_ngn) * rate);
      } catch {
        if (available.includes('NGN')) {
          displayPrice = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(Number(book.soft_copy_price_ngn));
        } else {
          checkoutAvailable = false;
        }
      }
    }
  }
  const related = (await getPosts({ publishedOnly: true, postType: 'book' })).filter((item) => item.id !== book.id).slice(0, 3);

  return (
    <>
      <article className="container max-w-6xl py-10 md:py-16">
        <Link href="/books" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-primary"><ArrowLeft size={14}/>Back to the bookshelf</Link>
        <header className="mt-9 grid items-center gap-10 md:grid-cols-[0.72fr_1.28fr] md:gap-16">
          <div className="mx-auto w-full max-w-[390px]">
            <div className="relative overflow-hidden rounded-r-xl rounded-l-md bg-muted shadow-[18px_24px_42px_-18px_rgba(0,0,0,0.5)]">
              <div className="aspect-[3/4]">
                {book.cover_image_url ? <img src={book.cover_image_url} alt={book.title} className="h-full w-full object-cover"/> : <div className="flex h-full flex-col items-center justify-center gap-4 bg-gradient-to-br from-muted to-muted/50 p-8 text-center"><BookOpen className="h-16 w-16 text-muted-foreground/40"/><span className="font-display text-2xl font-semibold">{book.title}</span></div>}
              </div>
              <span className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/25 to-transparent"/>
            </div>
          </div>
          <div className="py-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-primary">{book.category ?? 'From the bookshelf'}</p>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.06] tracking-tight sm:text-5xl lg:text-6xl">{book.title}</h1>
            {book.excerpt && <p className="mt-6 max-w-2xl text-base leading-8 text-muted-foreground sm:text-lg">{book.excerpt}</p>}
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 text-xs text-muted-foreground">
              {book.published_at && <span className="inline-flex items-center gap-2"><Calendar size={14}/><time dateTime={book.published_at}>{format(new Date(book.published_at), 'd MMMM yyyy')}</time></span>}
              {book.reading_time && <span className="inline-flex items-center gap-2"><Clock size={14}/>{book.reading_time} min</span>}
            </div>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#book-preview" className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-6 text-xs font-semibold uppercase tracking-[0.12em] text-primary-foreground transition-transform hover:-translate-y-0.5">Read the preview<ArrowUpRight size={15}/></a>
              <Link href={checkoutAvailable ? `/books/${book.slug}/order` : `/contact?category=book&book=${encodeURIComponent(book.title)}`} className="inline-flex h-11 items-center gap-2 rounded-full border border-border px-6 text-xs font-semibold uppercase tracking-[0.12em] transition-colors hover:border-primary hover:text-primary">{checkoutAvailable ? 'Get the complete book' : 'Request a copy'}</Link>
            </div>
            <div className="mt-4">
              <Link href={`/books/${book.slug}/physical-order`} className="text-xs font-medium text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-primary">Interested in a physical hard copy? Request one</Link>
            </div>
          </div>
        </header>

        {book.gallery_urls && <div className="mt-16 border-t border-border/70 pt-10"><p className="mb-5 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Inside the book</p><Gallery items={parseGalleryUrls(book.gallery_urls)} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"/></div>}
        <section id="book-preview" className="mx-auto mt-16 max-w-3xl border-t border-border/70 pt-10 md:mt-24">
          <p className="mb-6 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">A closer look</p>
          <BookPreviewGate content={book.content} title={book.title} slug={book.slug} enabled={Number(book.soft_copy_enabled) === 1} accessMode={book.book_access_mode} priceNgn={Number(book.soft_copy_price_ngn) || 0} priceLabel={displayPrice} previewPages={Number(book.soft_copy_preview_pages) || 0} hasPrivatePdf={isPrivateBookStorageConfigured() && !!book.soft_copy_pdf_url && /^books\/[0-9a-f-]{36}\.pdf$/i.test(book.soft_copy_pdf_url)} heading={book.soft_copy_gate_heading} message={book.soft_copy_gate_message} buttonLabel={book.soft_copy_gate_button} checkoutAvailable={checkoutAvailable}/>
        </section>
      </article>
      {related.length > 0 && <section className="border-t border-border/70 bg-muted/25"><div className="container py-16 md:py-20"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Continue exploring</p><h2 className="mt-2 font-display text-2xl font-semibold tracking-tight">More from the bookshelf</h2><div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{related.map((item)=><Link key={item.id} href={`/books/${item.slug}`} className="group flex gap-4 rounded-xl border border-border/80 bg-card p-4 transition-all hover:-translate-y-1 hover:shadow-lg">{item.cover_image_url ? <img src={item.cover_image_url} alt={item.title} className="h-32 w-24 rounded-md object-cover"/> : <div className="grid h-32 w-24 place-items-center rounded-md bg-muted"><BookOpen/></div>}<div className="min-w-0 py-2"><h3 className="font-display text-lg font-semibold leading-snug group-hover:text-primary">{item.title}</h3>{item.excerpt && <p className="mt-2 line-clamp-3 text-xs leading-6 text-muted-foreground">{item.excerpt}</p>}</div></Link>)}</div></div></section>}
    </>
  );
}
