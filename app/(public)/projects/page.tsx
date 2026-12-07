import type { Metadata } from 'next';
import { PageHeader } from '@/components/layout/page-header';
import { ProjectCard } from '@/components/shared/project-card';
import { getCategories, getSetting } from '@/lib/data';
import { getProjects } from '@/lib/data/content';
import { getPageMetadata } from '@/lib/data';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getPageMetadata('projects');
  return {
    ...(meta.title.trim() ? { title: meta.title.trim() } : {}),
    ...(meta.description.trim() ? { description: meta.description.trim() } : {}),
  };
}

export default async function ProjectsPage() {
  const [meta, projects, categories, emptyHeading, emptyDescription, filterLabel] = await Promise.all([
    getPageMetadata('projects'), getProjects({ publishedOnly: true }), getCategories(),
    getSetting('projects_empty_heading'), getSetting('projects_empty_description'), getSetting('projects_filter_label'),
  ]);

  return (
    <>
      <PageHeader
        eyebrow={meta.eyebrow}
        title={meta.title}
        description={meta.description}
      />

      <section className="container pb-20 md:pb-28">
        {categories.length > 0 && (
          <div className="mb-10 flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {filterLabel ?? 'Filter'}
            </span>
            {categories.map((category) => (
              <span
                key={category.id}
                className="rounded-full border border-border/80 bg-card px-3.5 py-1.5 text-xs font-medium text-muted-foreground"
              >
                {category.name}
                <span className="ml-1.5 text-muted-foreground/60">
                  {projects.filter((p) => p.category === category.name).length}
                </span>
              </span>
            ))}
          </div>
        )}

        {projects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-20 text-center">
            <h2 className="font-display text-xl font-semibold">{emptyHeading ?? 'No projects published yet'}</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              {emptyDescription ?? 'Work is in progress and will be published here shortly. In the meantime, feel free to reach out directly.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}