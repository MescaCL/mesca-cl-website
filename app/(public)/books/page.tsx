import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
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
      <section className="container pb-20 pt-12 md:pb-28">
        {allPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-20 text-center">
            <BookOpen className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <h2 className="mt-4 font-display text-xl font-semibold">{emptyHeading ?? 'The bookshelf is taking shape'}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              {emptyDescription ?? 'Books and longer works will appear here when they are ready to share.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {allPosts.map((book) => (
              <article key={book.id} className="group overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm transition-all hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl">
                <Link href={`/books/${book.slug}`} className="block">
                  <div className="aspect-[4/3] overflow-hidden bg-muted">
                    {book.cover_image_url ? (
                      <img src={book.cover_image_url} alt={book.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-muted-foreground/40">
                        <BookOpen size={44} />
                      </div>
                    )}
                  </div>
                  <div className="p-6">
                    {book.category && <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-primary">{book.category}</p>}
                    <h2 className="mt-2 font-display text-xl font-semibold tracking-tight group-hover:text-primary">{book.title}</h2>
                    {book.excerpt && <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-muted-foreground">{book.excerpt}</p>}
                    <span className="mt-5 inline-flex text-sm font-semibold text-primary">{exploreBookLabel ?? 'Explore book'} <span aria-hidden="true" className="ml-1">→</span></span>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
