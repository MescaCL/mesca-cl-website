import Link from 'next/link';
import { ArrowUpRight, Clock, PenLine } from 'lucide-react';
import { format } from 'date-fns';
import { SectionHeading } from '@/components/sections/section-heading';
import { PostTypeBadge } from '@/components/shared/post-type-badge';
import type { Post } from '@/types';

interface LatestWritingProps {
  posts: Post[];
  copy?: { eyebrow: string; title: string; description: string };
}

export function LatestWriting({ posts, copy }: LatestWritingProps) {
  if (posts.length === 0) return null;
  const [lead, ...rest] = posts;

  return (
    <section className="border-t border-border/70">
      <div className="container py-20 md:py-24">
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <SectionHeading eyebrow={copy?.eyebrow ?? ''} title={copy?.title ?? ''} description={copy?.description ?? ''}/>
          <Link href="/blog" className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary/80">All articles<ArrowUpRight size={15} className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"/></Link>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
          <article className="group overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm">
            <Link href={`/blog/${lead.slug}`} className="relative block aspect-[16/9] overflow-hidden bg-muted">
              {lead.cover_image_url ? <img src={lead.cover_image_url} alt={lead.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]" loading="lazy"/> : <div className="grid h-full place-items-center text-muted-foreground/40"><PenLine size={42}/></div>}
              <span className="absolute left-4 top-4 rounded-full bg-background/90 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] backdrop-blur">Latest story</span>
            </Link>
            <div className="p-6 sm:p-8">
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground"><PostTypeBadge type={lead.post_type}/>{lead.category && <span className="font-semibold uppercase tracking-[0.12em]">{lead.category}</span>}{lead.published_at && <time dateTime={lead.published_at}>{format(new Date(lead.published_at), 'd MMM yyyy')}</time>}</div>
              <h3 className="mt-4 max-w-2xl font-display text-2xl font-semibold leading-tight tracking-tight sm:text-3xl"><Link href={`/blog/${lead.slug}`} className="transition-colors hover:text-primary">{lead.title}</Link></h3>
              {lead.excerpt && <p className="mt-3 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">{lead.excerpt}</p>}
              <Link href={`/blog/${lead.slug}`} className="mt-6 inline-flex items-center gap-2 border-b border-primary pb-2 text-xs font-semibold uppercase tracking-[0.12em] text-foreground transition-colors hover:text-primary">Read the story<ArrowUpRight size={14}/></Link>
            </div>
          </article>

          <div className="flex flex-col divide-y divide-border/70 border-y border-border/70">
            {rest.map((post) => (
              <article key={post.id} className="group grid grid-cols-[112px_1fr] gap-4 py-5 first:pt-0 last:pb-0 sm:grid-cols-[132px_1fr]">
                <Link href={`/blog/${post.slug}`} className="aspect-[4/5] overflow-hidden rounded-lg bg-muted">
                  {post.cover_image_url ? <img src={post.cover_image_url} alt={post.title} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" loading="lazy"/> : <div className="grid h-full place-items-center text-muted-foreground/40"><PenLine size={24}/></div>}
                </Link>
                <div className="min-w-0 py-1">
                  <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground"><PostTypeBadge type={post.post_type}/>{post.published_at && <time dateTime={post.published_at}>{format(new Date(post.published_at), 'd MMM yyyy')}</time>}</div>
                  <h4 className="mt-2 font-display text-base font-semibold leading-snug tracking-tight group-hover:text-primary sm:text-lg"><Link href={`/blog/${post.slug}`}>{post.title}</Link></h4>
                  {post.excerpt && <p className="mt-2 line-clamp-2 text-xs leading-6 text-muted-foreground sm:text-sm">{post.excerpt}</p>}
                  {post.reading_time && <span className="mt-3 inline-flex items-center gap-1.5 text-[10px] text-muted-foreground"><Clock size={12}/>{post.reading_time} min read</span>}
                </div>
              </article>
            ))}
            {rest.length === 0 && <div className="flex flex-1 flex-col justify-center rounded-xl bg-muted/25 p-7"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">The journal</p><p className="mt-3 font-display text-xl font-semibold">More ideas are taking shape.</p><p className="mt-2 text-sm leading-6 text-muted-foreground">Come back as new stories and field notes are published.</p></div>}
          </div>
        </div>
      </div>
    </section>
  );
}

export function EmptyWriting() {
  return (
    <section className="container py-20">
      <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-16 text-center">
        <PenLine className="mx-auto h-10 w-10 text-muted-foreground/50"/>
        <h2 className="mt-4 font-display text-xl font-semibold">Writing is on the way</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">The first articles are being written now. Get in touch if you want to hear when they drop.</p>
      </div>
    </section>
  );
}