import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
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
    openGraph: {
      title: book.seo_title ?? book.title,
      description: book.seo_description ?? book.excerpt ?? undefined,
      images: book.cover_image_url ? [book.cover_image_url] : undefined,
    },
  };
}

/** Open the protected, page-limited PDF directly instead of an intermediate book page. */
export default async function BookDetailPage({ params }: PageProps) {
  const { slug } = await params;
  const book = await getPostBySlug(slug);
  if (!book || book.post_type !== 'book') notFound();
  redirect(`/api/books/preview/${encodeURIComponent(slug)}`);
}
