import type { Metadata } from 'next';
import { ArrowUpRight, Milestone, MapPin } from 'lucide-react';
import Link from 'next/link';
import { PageHeader } from '@/components/layout/page-header';
import { getMilestones, getNowItems } from '@/lib/data/content';
import { getPageMetadata, getSetting } from '@/lib/data';
import { ContentRenderer } from '@/components/public/content-renderer';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getPageMetadata('journey');
  return { title: meta.title, description: meta.description };
}

export default async function JourneyPage() {
  const [meta, milestones, nowItems, emptyHeading, emptyDescription, chapterHeading, chapterDescription] = await Promise.all([
    getPageMetadata('journey'), getMilestones(), getNowItems(),
    getSetting('journey_empty_heading'), getSetting('journey_empty_description'),
    getSetting('journey_chapter_heading'), getSetting('journey_chapter_description'),
  ]);

  return (
    <>
      <PageHeader eyebrow={meta.eyebrow} title={meta.title} description={meta.description}/>
      <section className="container py-14 md:py-20">
        {milestones.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-20 text-center">
            <MapPin className="mx-auto h-10 w-10 text-muted-foreground/50"/>
            <h2 className="mt-4 font-display text-xl font-semibold">{emptyHeading ?? 'The timeline is being mapped'}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">{emptyDescription ?? 'Milestones will appear here as the journey progresses.'}</p>
          </div>
        ) : (
          <div className="mx-auto max-w-5xl">
            <div className="mb-12 flex items-end justify-between border-b border-border pb-5">
              <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">A work in progress</p><h2 className="mt-2 font-display text-2xl font-semibold tracking-tight sm:text-3xl">Chapters so far</h2></div>
              <span className="font-mono text-xs text-muted-foreground">{String(milestones.length).padStart(2, '0')} MOMENTS</span>
            </div>
            <ol className="relative">
              <span aria-hidden="true" className="absolute bottom-8 left-[15px] top-4 w-px bg-gradient-to-b from-primary/50 via-border to-transparent md:left-1/2"/>
              {milestones.map((milestone, index) => (
                <li key={milestone.id} className="relative grid gap-5 pb-14 last:pb-0 md:grid-cols-2 md:gap-14">
                  <div className={index % 2 === 0 ? 'md:pr-8' : 'md:order-2 md:pl-8'}>
                    <div className="relative z-10 mb-4 flex items-center gap-4 md:hidden">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-primary/30 bg-background font-mono text-[10px] font-semibold text-primary">{String(index + 1).padStart(2,'0')}</span>
                      <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-primary">{milestone.milestone_date ?? 'A moment in the journey'}</span>
                    </div>
                    <article className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm transition-shadow hover:shadow-lg">
                      {milestone.image_url && <div className="overflow-hidden bg-muted"><img src={milestone.image_url} alt={milestone.title} className="max-h-[430px] w-full object-cover transition-transform duration-700 hover:scale-[1.02]" loading="lazy"/></div>}
                      <div className="p-6 sm:p-8">
                        {milestone.category && <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">{milestone.category}</p>}
                        <h3 className="mt-2 font-display text-xl font-semibold leading-snug tracking-tight sm:text-2xl">{milestone.title}</h3>
                        {milestone.description && <ContentRenderer content={milestone.description} className="editorial-content mt-4 text-sm leading-7 text-muted-foreground"/>}
                        {milestone.link_url && <Link href={milestone.link_url} className="mt-5 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-primary">Explore more<ArrowUpRight size={14}/></Link>}
                      </div>
                    </article>
                  </div>
                  <div className={index % 2 === 0 ? 'hidden md:order-2 md:block md:pl-8' : 'hidden md:block md:pr-8'}>
                    <div className={index % 2 === 0 ? 'sticky top-28 pt-7' : 'sticky top-28 pt-7 text-right'}>
                      <span className="font-mono text-xs uppercase tracking-[0.18em] text-primary">{milestone.milestone_date ?? 'A moment in the journey'}</span>
                      <p className="mt-3 font-display text-5xl font-semibold tracking-tight text-foreground/10">{String(index + 1).padStart(2,'0')}</p>
                    </div>
                  </div>
                  <span aria-hidden="true" className="absolute left-[8px] top-1 hidden h-[15px] w-[15px] rounded-full border-4 border-background bg-primary shadow-[0_0_0_1px_hsl(var(--primary)/.3)] md:left-[calc(50%-7px)] md:block"/>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      {nowItems.length > 0 && (
        <section className="border-t border-border/70 bg-muted/25">
          <div className="container py-16 md:py-24">
            <div className="max-w-2xl"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">Present tense</p><h2 className="mt-3 font-display text-3xl font-semibold tracking-tight">{chapterHeading ?? 'Chapter in progress'}</h2><p className="mt-4 text-sm leading-7 text-muted-foreground">{chapterDescription ?? 'The next part of the story is being written right now.'}</p></div>
            <div className="mt-9 grid gap-5 md:grid-cols-2">
              {nowItems.map((item) => (
                <article key={item.id} className="rounded-2xl border border-border/80 bg-card p-6 sm:p-8">
                  {item.category && <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">{item.category}</p>}
                  <h3 className="mt-2 font-display text-xl font-semibold tracking-tight">{item.title}</h3>
                  {item.image_url && <img src={item.image_url} alt={item.title} className="mt-5 max-h-64 w-full rounded-xl object-cover" loading="lazy"/>}
                  {item.description && <p className="mt-4 text-sm leading-7 text-muted-foreground">{item.description}</p>}
                  {item.next_milestone && <p className="mt-5 flex items-center gap-2 text-xs text-muted-foreground"><Milestone size={13} className="text-primary"/>Next: {item.next_milestone}</p>}
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}