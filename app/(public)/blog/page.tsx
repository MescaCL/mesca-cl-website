import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpRight, BookOpen, Clock, PenLine } from 'lucide-react';
import { format } from 'date-fns';
import { PageHeader } from '@/components/layout/page-header';
import { PostTypeBadge } from '@/components/shared/post-type-badge';
import { getPageMetadata, getSetting } from '@/lib/data';
import { getPosts } from '@/lib/data/content';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getPageMetadata('blog');
  return {
    ...(meta.title.trim() ? { title: meta.title.trim() } : {}),
    ...(meta.description.trim() ? { description: meta.description.trim() } : {}),
  };
}

export default async function BlogPage() {
  const [allPosts, meta, emptyHeading, emptyDescription, readArticleLabel] = await Promise.all([
    getPosts({ publishedOnly: true }), getPageMetadata('blog'), getSetting('blog_empty_heading'),
    getSetting('blog_empty_description'), getSetting('blog_read_article_label'),
  ]);
  const posts = allPosts.filter((post) => post.post_type !== 'book');
  const [featured, ...stories] = posts;
  const readLabel = readArticleLabel ?? 'Read the story';

  return (
    <>
      <PageHeader eyebrow={meta.eyebrow} title={meta.title} description={meta.description} />
      <section className="container pb-24 md:pb-32">
        {posts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-20 text-center">
            <PenLine className="mx-auto h-10 w-10 text-muted-foreground/50" />
            <h2 className="mt-4 font-display text-xl font-semibold">{emptyHeading ?? 'The next story is being written'}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{emptyDescription ?? 'Essays, field notes and reflections will appear here as they are published.'}</p>
          </div>
        ) : (
          <>
            {featured && (
              <article className="grid overflow-hidden rounded-[1.75rem] border border-border/80 bg-card shadow-sm lg:grid-cols-[1.15fr_0.85fr]">
                <Link href={`/blog/${featured.slug}`} className="group relative block min-h-[260px] overflow-hidden bg-muted sm:min-h-[380px] lg:min-h-[520px]">
                  {featured.cover_image_url ? (
                    <img src={featured.cover_image_url} alt={featured.title} className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-muted to-muted/40"><BookOpen className="h-16 w-16 text-muted-foreground/30" /></div>
                  )}
                  <span className="absolute left-5 top-5 rounded-full bg-background/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-foreground backdrop-blur">Featured story</span>
                </Link>
                <div className="flex flex-col justify-center p-7 sm:p-10 lg:p-12">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                    <PostTypeBadge type={featured.post_type} />
                    {featured.category && <span className="font-semibold uppercase tracking-[0.14em]">{featured.category}</span>}
                  </div>
                  <h2 className="mt-6 font-display text-3xl font-semibold leading-[1.08] tracking-tight sm:text-4xl lg:text-[2.75rem]">{featured.title}</h2>
                  {featured.excerpt && <p className="mt-5 text-base leading-8 text-muted-foreground">{featured.excerpt}</p>}
                  <div className="mt-7 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                    {featured.published_at && <time dateTime={featured.published_at}>{format(new Date(featured.published_at), 'd MMMM yyyy')}</time>}
                    {featured.reading_time && <span className="inline-flex items-center gap-1.5"><Clock size={13}/>{featured.reading_time} min read</span>}
                  </div>
                  <Link href={`/blog/${featured.slug}`} className="mt-9 inline-flex w-fit items-center gap-2 border-b border-primary pb-2 text-sm font-semibold text-foreground transition-colors hover:text-primary">{readLabel}<ArrowUpRight size={16}/></Link>
                </div>
              </article>
            )}

            {stories.length > 0 && (
              <div className="mt-16 md:mt-20">
                <div className="flex items-end justify-between border-b border-border pb-4">
                  <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">The journal</p><h2 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">More to explore</h2></div>
                  <span className="font-mono text-xs text-muted-foreground">{String(stories.length).padStart(2, '0')} STORIES</span>
                </div>
                <div className="mt-8 grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
                  {stories.map((post, index) => (
                    <article key={post.id} className="group">
                      <Link href={`/blog/${post.slug}`} className="relative mb-5 block aspect-[16/10] overflow-hidden rounded-xl bg-muted">
                        {post.cover_image_url ? <img src={post.cover_image_url} alt={post.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]" loading="lazy"/> : <div className="flex h-full items-center justify-center"><BookOpen className="h-10 w-10 text-muted-foreground/30"/></div>}
                        <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider backdrop-blur">{post.category ?? 'Journal'}</span>
                      </Link>
                      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                        <PostTypeBadge type={post.post_type}/>
                        {post.published_at && <time dateTime={post.published_at}>{format(new Date(post.published_at), 'd MMM yyyy')}</time>}
                        {post.reading_time && <span>{post.reading_time} min read</span>}
                      </div>
                      <h3 className="mt-3 font-display text-xl font-semibold leading-snug tracking-tight transition-colors group-hover:text-primary"><Link href={`/blog/${post.slug}`}>{post.title}</Link></h3>
                      {post.excerpt && <p className="mt-3 line-clamp-3 text-sm leading-7 text-muted-foreground">{post.excerpt}</p>}
                      <Link href={`/blog/${post.slug}`} className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-primary">{readLabel}<ArrowUpRight size={14}/></Link>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </>
  );
}