'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { LockKeyhole, Sparkles, ArrowRight, BookOpen } from 'lucide-react';
import { ContentRenderer } from '@/components/public/content-renderer';

interface BookPreviewGateProps {
  content: string | null;
  title: string;
  slug: string;
  enabled: boolean;
  accessMode: string;
  priceNgn: number;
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
  content, title, slug, enabled, accessMode, priceNgn, previewPages = 0,
  hasPrivatePdf = false, heading, message, buttonLabel, checkoutAvailable = false,
}: BookPreviewGateProps) {
  const showGate = enabled && accessMode !== 'free';
  const checkoutHref = `/books/${encodeURIComponent(slug)}/order`;
  const hasPageLimitedPreview = showGate && hasPrivatePdf && previewPages > 0;

  return (
    <div className="relative">
      {showGate ? (
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card">
          {hasPageLimitedPreview ? (
            <iframe
              title={title + ' free PDF preview'}
              src={`/api/books/preview/${encodeURIComponent(slug)}`}
              className="h-[760px] w-full bg-white"
              loading="lazy"
              sandbox="allow-same-origin"
            />
          ) : (
            <div className="min-h-48 p-6 text-sm leading-7 text-muted-foreground">
              <p className="font-semibold text-foreground">Free preview</p>
              <p className="mt-2">A page-limited PDF preview will appear here when a private PDF and the number of free preview pages have been configured by the publisher.</p>
            </div>
          )}
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[420px]"
            initial={{ opacity: 0.82 }}
            animate={{ opacity: [0.82, 1, 0.88] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
            style={{ background: 'linear-gradient(to bottom, transparent 0%, hsl(var(--background) / 0.62) 25%, hsl(var(--background) / 0.94) 58%, hsl(var(--background)) 100%)' }}
          />
          <motion.div
            className="absolute inset-x-3 bottom-5 z-10 mx-auto max-w-xl overflow-hidden rounded-3xl border border-primary/20 bg-background/95 p-6 text-center shadow-[0_24px_90px_-30px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:inset-x-8 sm:bottom-10 sm:p-9"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          >
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-x-20 -top-28 h-52 rounded-full bg-gradient-to-r from-primary/0 via-primary/15 to-primary/0 blur-3xl"
              animate={{ x: ['-12%', '12%', '-12%'], opacity: [0.45, 0.9, 0.45] }}
              transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
            />
            <div className="relative">
              <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
                <LockKeyhole size={21}/>
              </div>
              <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary"><Sparkles size={12}/> A little further</p>
              <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight sm:text-3xl">{heading?.trim() || 'There is more to this story.'}</h2>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-muted-foreground">{message?.trim() || 'You have reached the end of the free preview. Unlock the complete book to continue exploring every chapter and keep your own digital copy.'}</p>
              {checkoutAvailable && priceNgn > 0 && <p className="mt-4 font-display text-xl font-semibold">{naira(priceNgn)} <span className="font-sans text-xs font-normal text-muted-foreground">for the complete digital copy</span></p>}
              <Link href={checkoutAvailable ? checkoutHref : `/contact?category=book_request&book=${encodeURIComponent(title)}`} className="group mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-7 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-primary-foreground shadow-lg shadow-primary/15 transition-all hover:-translate-y-0.5 hover:shadow-xl">
                {checkoutAvailable ? (buttonLabel?.trim() || 'Unlock the complete book') : 'Request availability'} <ArrowRight size={15} className="transition-transform group-hover:translate-x-1"/>
              </Link>
              <p className="mt-4 flex items-center justify-center gap-2 text-[11px] text-muted-foreground"><BookOpen size={13}/> {checkoutAvailable ? 'Continue reading the complete edition on Mesca CL' : 'Ask about availability of the complete edition'}</p>
            </div>
          </motion.div>
        </div>
      ) : (
        <ContentRenderer content={content} className="editorial-content"/>
      )}
    </div>
  );
}
