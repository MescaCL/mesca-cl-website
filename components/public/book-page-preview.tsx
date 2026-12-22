'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, BookOpen, LockKeyhole } from 'lucide-react';

interface BookPagePreviewProps {
  title: string;
  slug: string;
  pageCount: number;
  checkoutHref: string;
  checkoutAvailable: boolean;
  buttonLabel: string;
  heading: string;
  message: string;
}

type PdfViewport = { width: number; height: number };
type PdfPage = {
  getViewport: (options: { scale: number }) => PdfViewport;
  render: (options: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewport }) => { promise: Promise<void>; cancel?: () => void };
};
type PdfDocument = { getPage: (page: number) => Promise<PdfPage> };
type PdfJsApi = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (source: { url: string }) => { promise: Promise<PdfDocument> };
};

declare global {
  interface Window { pdfjsLib?: PdfJsApi }
}

const PDFJS_VERSION = '3.11.174';
let pdfJsPromise: Promise<PdfJsApi> | null = null;

function loadPdfJs(): Promise<PdfJsApi> {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (pdfJsPromise) return pdfJsPromise;

  pdfJsPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.min.js`;
    script.async = true;
    script.onload = () => {
      if (!window.pdfjsLib) {
        pdfJsPromise = null;
        reject(new Error('The reading viewer could not be loaded.'));
        return;
      }
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.js`;
      resolve(window.pdfjsLib);
    };
    script.onerror = () => { pdfJsPromise = null; reject(new Error('The reading viewer could not be loaded.')); };
    document.head.appendChild(script);
  });
  return pdfJsPromise;
}

export function BookPagePreview({
  title, slug, pageCount, checkoutHref, checkoutAvailable, buttonLabel, heading, message,
}: BookPagePreviewProps) {
  const totalPages = Math.max(1, Math.min(100, Math.floor(pageCount || 1)));
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const finalPage = page === totalPages;

  useEffect(() => {
    let cancelled = false;
    let renderTask: { promise: Promise<void>; cancel?: () => void } | undefined;
    setLoading(true);
    setError('');

    const render = async () => {
      try {
        const pdfjs = await loadPdfJs();
        if (cancelled || !canvasRef.current) return;
        const pdf = await pdfjs.getDocument({
          url: `/api/books/preview/${encodeURIComponent(slug)}?viewer=1`,
        }).promise;
        if (cancelled || !canvasRef.current) return;

        const pdfPage = await pdf.getPage(page);
        if (cancelled || !canvasRef.current) return;
        const viewport = pdfPage.getViewport({ scale: Math.min(2, Math.max(1.2, window.devicePixelRatio || 1)) });
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('Canvas rendering is unavailable.');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = '100%';
        canvas.style.height = 'auto';
        renderTask = pdfPage.render({ canvasContext: context, viewport });
        await renderTask.promise;
        if (!cancelled) setLoading(false);
      } catch {
        if (!cancelled) {
          setLoading(false);
          setError('This preview page could not be displayed. Please try again.');
        }
      }
    };

    void render();
    return () => {
      cancelled = true;
      try { renderTask?.cancel?.(); } catch { /* A completed render needs no cancellation. */ }
    };
  }, [page, slug, retryKey]);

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
        {loading && <div className="grid min-h-[55vh] place-items-center text-sm text-white/65">Preparing your reading preview…</div>}
        {error && <div className="grid min-h-[55vh] place-items-center px-6 text-center text-sm text-white"><div><BookOpen className="mx-auto h-8 w-8 text-violet-200"/><p className="mt-3">{error}</p><button type="button" onClick={() => setRetryKey((current) => current + 1)} className="mt-4 rounded-lg bg-white/10 px-4 py-2 text-xs font-semibold">Retry page</button></div></div>}
        <canvas
          ref={canvasRef}
          aria-label={`Page ${page} of ${title}`}
          onContextMenu={(event) => event.preventDefault()}
          className={`mx-auto block max-h-[78vh] w-full select-none object-contain ${loading || error ? 'hidden' : ''}`}
        />
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
        <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-35">
          <ArrowLeft size={14}/> Previous
        </button>
        <span className="text-xs tabular-nums text-muted-foreground">Page {page} of {totalPages}</span>
        <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={finalPage} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-3 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-35">
          Next <ArrowRight size={14}/>
        </button>
      </div>

      {finalPage && !loading && !error && (
        <div className="border-t border-violet-300/20 bg-[#0c0714] px-5 py-6 text-center text-white sm:px-8">
          <div className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-violet-300/10 text-violet-200"><LockKeyhole size={18}/></div>
          <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-violet-200">You have reached the end of the preview</p>
          <h2 className="mt-2 font-display text-xl font-semibold">{heading}</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-white/65">{message}</p>
          <Link href={checkoutHref} className="mt-5 inline-flex min-h-14 w-full max-w-lg items-center justify-center gap-3 rounded-2xl bg-violet-300 px-6 py-4 text-sm font-extrabold uppercase tracking-[0.1em] text-[#10091a] shadow-xl transition hover:-translate-y-0.5 hover:bg-violet-200">
            {checkoutAvailable ? buttonLabel : 'Request the complete book'} <ArrowRight size={17}/>
          </Link>
        </div>
      )}
    </section>
  );
}
