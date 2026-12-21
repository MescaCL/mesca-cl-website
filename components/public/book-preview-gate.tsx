'use client';

import Link from 'next/link';
import { LockKeyhole, ArrowRight, BookOpen } from 'lucide-react';
import { ContentRenderer } from '@/components/public/content-renderer';

interface BookPreviewGateProps {
  content: string | null;
  title: string;
  slug: string;
  enabled: boolean;
  accessMode: string;
  priceNgn: number;
  priceLabel?: string;
  previewPages?: number;
  hasPrivatePdf?: boolean;
  heading?: string | null;
  message?: string | null;
  buttonLabel?: string | null;
  checkoutAvailable?: boolean;
}

const naira = (amount: number) => new Intl.NumberFormat('en-NG', {
  style: 'currency', currency: 'NGN', maximumFractionDigits: 0,
}).format(amount || 0);

export function BookPreviewGate({
  content, title, slug, enabled, accessMode, priceNgn, priceLabel = '', previewPages = 0,
  hasPrivatePdf = false, heading, message, buttonLabel, checkoutAvailable = false,
}: BookPreviewGateProps) {
  const showGate = enabled && accessMode !== 'free';
  const checkoutHref = `/books/${encodeURIComponent(slug)}/order`;
  const hasPageLimitedPreview = showGate && hasPrivatePdf && previewPages > 0;

  return (
    <div>
      {showGate ? (
        <>
          {hasPageLimitedPreview ? (
            <section aria-label={`${title} free PDF preview`} className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                <div className="flex items-center gap-2">
                  <BookOpen size={15} className="text-primary"/>
                  <p className="text-xs font-semibold text-foreground">Read inside the book</p>
                </div>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-primary">
                  {previewPages} free {previewPages === 1 ? 'page' : 'pages'}
                </span>
              </div>
              <iframe
                title={title + ' free PDF preview'}
                src={`/api/books/preview/${encodeURIComponent(slug)}#toolbar=1&navpanes=0&scrollbar=1&view=FitH`}
                className="block h-[82vh] min-h-[640px] max-h-[1000px] w-full bg-white"
                loading="lazy"
              />
              <div className="border-t border-border bg-muted/30 px-4 py-3 text-center text-xs text-muted-foreground">
                The preview ends inside the PDF at page {previewPages}. The remaining pages are locked.
              </div>
            </section>
          ) : (
            <div className="min-h-48 rounded-2xl border border-border bg-card p-6 text-sm leading-7 text-muted-foreground">
              <p className="font-semibold text-foreground">Free preview</p>
              <p className="mt-2">A page-limited PDF preview will appear here when a private PDF and the number of free preview pages have been configured by the publisher.</p>
            </div>
          )}

          <section aria-labelledby="book-preview-paywall-title" className="relative mx-auto mt-8 max-w-xl overflow-hidden rounded-3xl border border-primary/20 bg-background p-6 text-center shadow-[0_24px_90px_-30px_rgba(0,0,0,0.25)] sm:p-9">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
              <LockKeyhole size={21}/>
            </div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">The rest is waiting</p>
            <h2 id="book-preview-paywall-title" className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{heading?.trim() || 'There is more to this story.'}</h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-muted-foreground">{message?.trim() || 'You have reached the end of the free preview. Unlock the complete book to continue exploring every chapter and keep your own digital copy.'}</p>
            {checkoutAvailable && priceNgn > 0 && <p className="mt-4 font-display text-xl font-semibold">{priceLabel || naira(priceNgn)} <span className="font-sans text-xs font-normal text-muted-foreground">for the complete digital copy</span></p>}
            <Link href={checkoutAvailable ? checkoutHref : `/contact?category=book_request&book=${encodeURIComponent(title)}`} className="group mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-primary-foreground shadow-lg shadow-primary/15 transition-all hover:-translate-y-0.5 hover:shadow-xl">
              {checkoutAvailable ? (buttonLabel?.trim() || 'Unlock the complete book') : 'Request availability'} <ArrowRight size={15} className="transition-transform group-hover:translate-x-1"/>
            </Link>
            <p className="mt-4 flex items-center justify-center gap-2 text-[11px] text-muted-foreground"><BookOpen size={13}/> {checkoutAvailable ? 'Continue reading the complete edition on Mesca CL' : 'Ask about availability of the complete edition'}</p>
          </section>
        </>
      ) : (
        <ContentRenderer content={content} className="editorial-content"/>
      )}
    </div>
  );
}
