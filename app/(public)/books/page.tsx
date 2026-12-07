import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { getPageMetadata, getSetting } from '@/lib/data';
import { getPosts } from '@/lib/data/content';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getPageMetadata('books');
  return { ...(meta.title.trim() ? { title: meta.title.trim() } : {}), ...(meta.description.trim() ? { description: meta.description.trim() } : {}) };
}

export default async function BooksPage() {
  const [meta, allPosts, emptyHeading, emptyDescription, exploreBookLabel] = await Promise.all([
    getPageMetadata('books'), getPosts({ publishedOnly: true, postType: 'book' }),
    getSetting('books_empty_heading'), getSetting('books_empty_description'), getSetting('books_explore_book_label'),
  ]);

  return (
    <>
      <PageHeader eyebrow={meta.eyebrow} title={meta.title} description={meta.description} />
      <section className="container pb-24 pt-10 md:pb-32">
        {allPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-20 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-muted-foreground/50"/>
            <h2 className="mt-4 font-display text-xl font-semibold">{emptyHeading ?? 'A bookshelf in the making'}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">{emptyDescription ?? 'Books, longer works and reading notes will find their place here.'}</p>
          </div>
        ) : (
          <>
            <div className="mb-10 flex items-end justify-between border-b border-border pb-4">
              <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Selected works</p><h2 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">The bookshelf</h2></div>
              <span className="font-mono text-xs text-muted-foreground">{String(allPosts.length).padStart(2, '0')} TITLES</span>
            </div>
            <div className="grid gap-x-9 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
              {allPosts.map((book) => (
                <article key={book.id} className="group">
                  <Link href={`/books/${book.slug}`} className="relative mx-auto block max-w-[310px] overflow-hidden rounded-r-xl rounded-l-md bg-muted shadow-[10px_14px_28px_-16px_rgba(0,0,0,0.55)] transition duration-500 group-hover:-translate-y-2 group-hover:shadow-[14px_22px_34px_-16px_rgba(0,0,0,0.55)]">
                    <div className="aspect-[3/4]">
                      {book.cover_image_url ? <img src={book.cover_image_url} alt={book.title} className="h-full w-full object-cover"/> : <div className="flex h-full flex-col items-center justify-center gap-4 bg-gradient-to-br from-muted to-muted/50 p-8 text-center"><BookOpen className="h-12 w-12 text-muted-foreground/40"/><span className="font-display text-xl font-semibold">{book.title}</span></div>}
                    </div>
                    <span className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-black/20 to-transparent"/>
                  </Link>
                  <div className="mx-auto mt-6 max-w-[310px]">
                    {book.category && <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">{book.category}</p>}
                    <h3 className="mt-2 font-display text-xl font-semibold leading-snug tracking-tight"><Link href={`/books/${book.slug}`} className="transition-colors hover:text-primary">{book.title}</Link></h3>
                    {book.excerpt && <p className="mt-3 line-clamp-3 text-sm leading-7 text-muted-foreground">{book.excerpt}</p>}
                    <Link href={`/books/${book.slug}`} className="mt-5 inline-flex items-center gap-2 border-b border-border pb-2 text-xs font-semibold uppercase tracking-[0.12em] transition-colors hover:border-primary hover:text-primary">{exploreBookLabel ?? 'Explore this book'}<ArrowUpRight size={14}/></Link>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>
    </>
  );
}