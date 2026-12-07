import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Calendar, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { PostTypeBadge } from '@/components/shared/post-type-badge';
import { Gallery, parseGalleryUrls } from '@/components/public/gallery';
import { ContentRenderer } from '@/components/public/content-renderer';
import { CommentsSection } from '@/components/comments/comments-section';
import { getPostBySlug, getPosts } from '@/lib/data/content';
import { getCommentsByPost } from '@/lib/data';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) {
    return { title: 'Post not found' };
  }

  return {
    title: post.seo_title ?? post.title,
    description: post.seo_description ?? post.excerpt ?? undefined,
    openGraph: {
      title: post.seo_title ?? post.title,
      description: post.seo_description ?? post.excerpt ?? undefined,
      type: 'article',
      publishedTime: post.published_at ?? undefined,
    },
  };
}

export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) notFound();

  const [relatedPosts, comments] = await Promise.all([
    getPosts({ publishedOnly: true, category: post.category ?? undefined }),
    getCommentsByPost(post.id, true),
  ]);
  const initialComments = comments.map(({ id, author_name, content, status, created_at }) => ({
    id, author_name, content, status, created_at,
  }));
  const related = relatedPosts
    .filter((p) => p.id !== post.id && p.post_type !== 'book')
    .slice(0, 3);
  const tags = (post.tags ?? '')
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean);

  return (
    <>
      <article className="container max-w-3xl py-12 md:py-16">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft size={15} />
          All articles
        </Link>

        <header className="mt-8">
          <div className="flex flex-wrap items-center gap-3">
            <PostTypeBadge type={post.post_type} />
            {post.category && (
              <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                {post.category}
              </span>
            )}
          </div>

          <h1 className="mt-5 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl md:text-5xl">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
              {post.excerpt}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
            {post.published_at && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={13} />
                <time dateTime={post.published_at}>
                  {format(new Date(post.published_at), 'd MMMM yyyy')}
                </time>
              </span>
            )}
            {post.reading_time ? (
              <span className="inline-flex items-center gap-1.5">
                <Clock size={13} />
                {post.reading_time} min read
              </span>
            ) : null}
          </div>

          {post.cover_image_url && (
            <div className="mt-10 rounded-2xl overflow-hidden border border-border shadow-sm">
              <img
                src={post.cover_image_url}
                alt={post.title}
                className="w-full h-auto object-cover"
                loading="lazy"
              />
            </div>
          )}
        </header>

        {post.gallery_urls && (
          <div className="mt-12 space-y-4">
            <h3 className="font-display text-lg font-semibold tracking-tight text-foreground">
              Media gallery
            </h3>
            <Gallery
              items={parseGalleryUrls(post.gallery_urls)}
              className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
            />
          </div>
        )}

        <ContentRenderer
          content={post.content}
          className="mt-12 border-t border-border/70 pt-10 prose prose-neutral dark:prose-invert max-w-none text-[15px] leading-[1.75] [&_img]:rounded-xl [&_a]:text-primary"
        />

        {tags.length > 0 && (
          <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-border/70 pt-8">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Tags
            </span>
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-md border border-border/80 bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </article>

      <div className="container max-w-3xl"><CommentsSection postId={post.id} initialComments={initialComments} /></div>

      {related.length > 0 && (
        <section className="border-t border-border/70 bg-muted/25">
          <div className="container max-w-5xl py-16 md:py-20">
            <h2 className="font-display text-2xl font-bold tracking-tight">Keep reading</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((item) => (
                <Link
                  key={item.id}
                  href={`/blog/${item.slug}`}
                  className="group rounded-2xl border border-border/80 bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-primary/30 hover:shadow-lg"
                >
                  <PostTypeBadge type={item.post_type} />
                  <h3 className="mt-4 font-display text-base font-semibold leading-snug tracking-tight transition-colors group-hover:text-primary">
                    {item.title}
                  </h3>
                  {item.excerpt && (
                    <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{item.excerpt}</p>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}