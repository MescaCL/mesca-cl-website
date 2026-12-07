import type { Metadata } from 'next';
import Link from 'next/link';
import { Search } from 'lucide-react';
import { format } from 'date-fns';
import { PageHeader } from '@/components/layout/page-header';
import { PostTypeBadge } from '@/components/shared/post-type-badge';
import { getPosts } from '@/lib/data/content';

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search articles, gists, and notes on Mesca CL.',
};

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const query = q ?? '';
  const results = query.trim() ? (await getPosts({ search: query, publishedOnly: true })).filter((post) => post.post_type !== 'book') : [];

  return (
    <>
      <PageHeader
        eyebrow="Writing"
        title="Search"
        description="Find articles, gists, and notes across the site."
      />

      <section className="container pb-20 md:pb-28">
        <div className="max-w-2xl mx-auto">
          <form method="GET" action="/search" className="relative mb-10">
            <Search
              size={16}
              className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <input
              type="text"
              name="q"
              defaultValue={query}
              placeholder="Search articles, gists, notesâ€¦"
              className="w-full h-11 rounded-xl border border-input bg-backgroun¶»§q«^