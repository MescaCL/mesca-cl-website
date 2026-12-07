import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Calendar, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { PostTypeBadge } from '@/components/shared/post-type-badge';
import { Gallery, parseGalleryUrls } from '@/components/public/gallery';
import { ContentRenderer } from '@/components/public/content-renderer';
import { CommentsSection } from '@/components/comments/comments-section';
import { getPostBySlug, getPosts } from '@/lib/data/content';
import { getCommentsByPost } from '@/lib/data';

export const dynamic = 'force-dynamic';
interface PageProps { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);
  if (!post) return { title: 'Post not found' };
  return {
    title: post.seo_title ?? post.title,
    description: post.seo_description ?? post.excerpt ?? undefined,
    openGraph: { title: post.seo_title ?? post.title, description: post.seo_description ?? post.excerpt ?? undefined, type: 'article', publishedTime: post.published_at ?? undefined, images: post.cover_image_url ? [post.cover_image_url] : undefined },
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
  const initialComments = comments.map(({ id, author_name, content, status, created_at }) => ({ id, author_name, content, status, created_at }));
  const related = relatedPosts.filter((p) => p.id !== post.id && p.post_type !== 'book').slice(0, 3);
  const tags = (post.tags ?? '').split(',').map((tag) => tag.trim()).filter(Boolean);

  return (
    <>
      <article className="pb-16 md:pb-24">
        <div className="container max-w-5xl pt-9">
          <Link href="/blog" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-primary"><ArrowLeft size={14}/>Back to the journal</Link>
          <header className="mx-auto mt-10 max-w-4xl text-center">
            <div className="flex flex-wrap items-center justify-center gap-3">
              <PostTypeBadge type={post.post_type}/>
              {post.category && <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">{post.category}</span>}
            </div>
            <h1 className="mt-7 font-display text-4xl font-semibold leading-[1.06] tracking-tight sm:text-5xl md:text-6xl lg:text-7xl">{post.title}</h1>
            {post.excerpt && <p className="mx-auto mt-7 max-w-3xl text-lg leading-8 text-muted-foreground sm:text-xl sm:leading-9">{post.excerpt}</p>}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-xs text-muted-foreground">
              {post.published_at && <span className="inline-flex items-center gap-2"><Calendar size={14}/><time dateTime={post.published_at}>{format(new Date(post.published_at), 'd MMMM yyyy')}</time></span>}
              {post.reading_time && <span className="inline-flex items-center gap-2"><Clock size={14}/>{post.reading_time} min read</span>}
              <span>By Mesca CL</span>
            </div>
          </header>
        </div>

        {post.cover_image_url && <figure className="container mt-12 max-w-6xl"><div className="overflow-hidden rounded-2xl bg-muted shadow-sm md:rounded-3xl"><img src={post.cover_image_url} alt={post.title} className="max-h-[680px] w-full object-cover" fetchPriority="high"/></div><figcaption className="mt-3 text-center text-[11px] text-muted-foreground">{post.title}</figcaption></figure>}

        <div className="container mt-12 max-w-6xl">
          {post.gallery_urls && <div className="mb-12"><p className="mb-5 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">In this story</p><Gallery items={parseGalleryUrls(post.gallery_urls)} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"/></div>}
          <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_220px] lg:gap-20">
            <div className="mx-auto w-full max-w-3xl">
              <ContentRenderer content={post.content} className="editorial-content"/>
              {tags.length > 0 && <div className="mt-12 flex flex-wrap items-center gap-2 border-t border-border/70 pt-8"><span className="mr-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Filed under</span>{tags.map((tag)=><span key={tag} className="rounded-full border border-border px-3 py-1.5 text-xs text-muted-foreground">#{tag}</span>)}</div>}
            </div>
            <aside className="hidden lg:block"><div className="sticky top-28 border-l border-border pl-6"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">The journal</p><p className="mt-3 font-display text-lg font-semibold leading-snug">Ideas, lessons and observations from the process.</p><Link href="/blog" className="mt-5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-primary">More stories<ArrowUpRight size={14}/></Link></div></aside>
          </div>
        </div>
      </article>

      <div className="container max-w-3xl"><CommentsSection postId={post.id} initialComments={initialComments}/></div>
      {related.length > 0 && <section className="mt-16 border-t border-border/70 bg-muted/25"><div className="container py-16 md:py-20"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Keep exploring</p><h2 className="mt-2 font-display text-2xl font-semibold tracking-tight">More from the journal</h2><div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{related.map((item)=><Link key={item.id} href={`/blog/${item.slug}`} className="group overflow-hidden rounded-xl border border-border/80 bg-card transition-all hover:-translate-y-1 hover:shadow-lg">{item.cover_image_url && <img src={item.cover_image_url} alt={item.title} className="aspect-[16/10] w-full object-cover"/>}<div className="p-5"><PostTypeBadge type={item.post_type}/><h3 className="mt-3 font-display text-lg font-semibold leading-snug group-hover:text-primary">{item.title}</h3>{item.excerpt && <p className="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">{item.excerpt}</p>}</div></Link>)}</div></div></section>}
    </>
  );
}