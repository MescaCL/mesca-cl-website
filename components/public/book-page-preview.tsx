'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, LockKeyhole } from 'lucide-react';

interface BookPagePreviewProps {
  title: string;
  slug: string;
  pageCount: number;
  checkoutHref: string;
  checkoutAvailable: boolean;
  buttonLabel: string;
}

export function BookPagePreview({
  title, slug, pageCount, checkoutHref, checkoutAvailable, buttonLabel,
}: BookPagePreviewProps) {
  const totalPages = Math.max(1, Math.min(100, Math.floor(pageCount || 1)));
  const [page, setPage] = useState(1);
  const [imageError, setImageError] = useState(false);
  const finalPage = page === totalPages;

  return (
    <section aria-label={title + ' protected reading preview'} className="overflow-hidden rounded-2xl border border-border bg-card shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-4 py-3">
        <div className="flex items-center gap-2">
          <BookOpen size={15} className="text-primary"/>
          <span className="text-xs font-semibold">Protected reading preview</span>
        </div>
        <span className="rounded-full bg-primary/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
          {totalPages} preview {totalPages === 1 ? 'page' : 'pages'}
        </span>
      </div>

      <div className="relative bg-[#17151c] p-2 sm:p-5">
        {!imageError ? (
          <img
            key={page}
            src={`/api/books/preview-image/${encodeURIComponent(slug)}/${page}`}
            alt={`Page ${page} of the ${title} preview`}
            draggable={false}
            onContextMenu={(event) => event.preventDefault()}
            onError={() => setImageError(true)}
            className="mx-auto block max-h-[78vh] w-full select-none object-contain"
          />
        ) : (
          <div className="grid min-h-[55vh] place-items-center px-6 text-center text-white">
            <div><BookOpen className="mx-auto h-8 w-8 text-violet-200"/><p className="mt-3 text-sm font-semibold">This page could not be displayed.</p><p className="mt-1 text-xs text-white/60">Please try again in a moment.</p><button type="button" onClick={() => setImageError(false)} className="mt-4 rounded-lg bg-white/10 px-4 py-2 text-xs font-semibold">Try again</button></div>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
        <button type="button" onClick={() => { setImageError(false); setPage((current) => Math.max(1, current - 1)); }} disabled={page <= 1} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-35">
          <ArrowLeft size={14}/> Previous
        </button>
        <span className="text-xs tabular-nums text-muted-foreground">Page {page} of {totalPages}</span>
        <button type="button" onClick={() => { setImageError(false); setPage((current) => Math.min(totalPages, current + 1)); }} disabled={finalPage} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-35">
          Next <ArrowRight size={14}/>
        </button>
      </div>

      {finalPage && (
        <div className="border-t border-violet-300/20 bg-[#0c0714] px-5 py-6 text-center text-white sm:px-8">
          <div className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-violet-300/10 text-violet-200"><LockKeyhole size={18}/></div>
          <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-200">You have reached the end of the preview</p>
          <h2 className="mt-2 font-display text-xl font-semibold">There is more waiting beyond these pages.</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-white/65">Unlock the complete edition to continue through every chapter and keep the full book close whenever you need it.</p>
          <Link href={checkoutHref} className="mt-5 inline-flex min-h-14 w-full max-w-lg items-center justify-center gap-3 rounded-2xl bg-violet-300 px-6 py-4 text-sm font-extrabold uppercase tracking-[0.1em] text-[#10091a] shadow-xl transition hover:-translate-y-0.5 hover:bg-violet-200">
            {checkoutAvailable ? buttonLabel : 'Request the complete book'} <ArrowRight size={17}/>
          </Link>
        </div>
      )}
    </section>
  );
}
