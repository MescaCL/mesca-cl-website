import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { PageHeader } from '@/components/layout/page-header';
import { PostTypeBadge } from '@/components/shared/post-type-badge';
import { getCategories, getPosts } from '@/lib/data';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category: categorySlug } = await params;
  const categories = await getCategories();
  const category = categories.find((c) => c.slug === categorySlug);
  if (!category) {
    return { title: 'Category not found' };
  }
  return {
    title: `Category: ${category.name}`,
    description: `Articles in the ${category.name} category.`,
  };
}

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category: categorySlug } = await params;
  const categories = await getCategories();
  const category = categories.find((c) => c.slug === categorySlug);
  if (!category) notFound();

  const posts = (await getPosts({ publishedOnly: true, category: category.name })).filter((post) => post.post_type !== 'book');

  return (
    <>
      <PageHeader
        eyebrow="Writing"
        title={category.name}
        description={`Articles in the ${category.name} category.`}
      />

      <section className="container pb-20 md:pb-28">
        {posts¶»§q«^