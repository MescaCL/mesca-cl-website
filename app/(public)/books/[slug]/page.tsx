import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Calendar, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { ContentRenderer } from '@/components/public/content-renderer';
import { Gallery, parseGalleryUrls } from '@/components/public/gallery';
import { getPostBySlug } from '@/lib/data/content';

export const dynamic = 'force-dynamic';

interface PageProps { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const book = await getPostBySlug(slug);
  if (!book || book.post_type !== 'book') return { title: 'Book not found' };
  return {
    title: book.seo_title ?? book.title,
    description: book.seo_description ?? book.excerpt ?? undefined,
    openGraph: { title: book.seo_title ?? book.title, description: book.seo_description ?? book.excerpt ?? undefined, images: book.cover_image_url ? [book.cover_image_url] : undefined },
  };
}

export default async function BookDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const book = await getPostBySlug(slug);
  if (!book || book.post_type !== 'book') notFound();

  return (
    <article className="container max-w-4xl py-12 md:py-16">
      <Link href="/books" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft size={15} /> All books
      </Link>
      <header className="mt-8">
        {book.category && <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{book.category}</p>}
        <h1 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl md:text-5xl">{book.title}</h1>
        {book.excerpt && <p className="mt-5 max-w-3xl text-base leading-relaxed text-muted-foreground sm:text-lg">{book.excerpt}</p>}
        <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          {book.published_at && <span className="inline-flex items-center gap-1.5"><Calendar size={13} /><time dateTime={book.published_at}>{format(new Date(book.published_at), 'd MMMM yyyy')}</time></span>}
          {book.reading_time && <span className="inline-flex items-center gap-1.5"><Clock size={13} />{book.reading_time} min</span>}
        </div>
        {book.cover_image_url && <div className="mt-10 max-w-2xl overflow-hidden rounded-2xl border border-border shadow-sm"><img src={book.cover_image_url} alt={book.title} className="h-auto w-full object-cover" /></div>}
      </header>
      {book.gallery_urls && <div className="mt-10"><Gallery items={parseGalleryUrls(book.gallery_urls)} className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" /></div>}
      <ContentRenderer content={book.content} className="prose prose-neutral dark:prose-invert mt-12 max-w-none border-t border-border/70 pt-10 text-[15px] leading-[1.75] [&_img]:rounded-xl [&_a]:text-primary" />
    </article>
  );
}