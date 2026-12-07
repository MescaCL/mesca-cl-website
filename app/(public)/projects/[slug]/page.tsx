import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ExternalLink, Github, Calendar, Tag } from 'lucide-react';
import { StatusBadge } from '@/components/shared/status-badge';
import { getProjectBySlug, getProjects } from '@/lib/data/content';
import { Gallery, parseGalleryUrls } from '@/components/public/gallery';
import { ContentRenderer } from '@/components/public/content-renderer';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) {
    return { title: 'Project not found' };
  }

  return {
    title: project.seo_title ?? project.title,
    description: project.seo_description ?? project.summary ?? undefined,
    openGraph: {
      title: project.seo_title ?? project.title,
      description: project.seo_description ?? project.summary ?? undefined,
      type: 'article',
    },
  };
}

export default async function ProjectDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const project = await getProjectBySlug(slug);
  if (!project) notFound();

  const related = (await getProjects({ publishedOnly: true, category: project.category ?? undefined }))
    .filter((p) => p.id !== project.id)
    .slice(0, 3);

  const technologies = (project.technolo¶»§q«^