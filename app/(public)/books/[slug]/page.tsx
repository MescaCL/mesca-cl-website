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
        <ArrowLeft size={15} /> All b¶»§q«^