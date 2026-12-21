import Link from 'next/link';
import { createHash } from 'node:crypto';
import { getDatabase } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export default async function BookAccessPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{64}$/i.test(token)) return <Unavailable />;
  const hash = createHash('sha256').update(token).digest('hex');
  const db = await getDatabase();
  let order: { book_title: string; status: string; order_type: string; download_token_expires_at: string | null } | undefined;
  try {
    order = await db.prepare(`
      SELECT book_title, status, order_type, download_token_expires_at
      FROM book_orders WHERE download_token_hash = ? LIMIT 1
    `).get(hash) as typeof order;
  } finally { db.close(); }

  if (!order || order.order_type !== 'digital' || !['paid', 'fulfilled'].includes(order.status) ||
      (order.download_token_expires_at && new Date(order.download_token_expires_at).getTime() <= Date.now())) {
    return <Unavailable />;
  }

  const fileUrl = `/api/books/access/${token}`;
  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:px-6">
      <div className="mx-auto max-w-5xl">
        <Link href="/books" className="text-sm text-muted-foreground hover:text-foreground">← Mesca CL Books</Link>
        <header className="my-6 flex flex-wrap items-end justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Your digital book</p><h1 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">{order.book_title}</h1><p className="mt-2 text-sm text-muted-foreground">Your complete copy is unlocked. Read online or save a copy to your device.</p></div>
          <a href={fileUrl + '?download=1'} className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Download PDF</a>
        </header>
        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <iframe title={order.book_title} src={fileUrl} className="h-[78vh] min-h-[560px] w-full" />
        </section>
        <p className="mt-4 text-center text-xs text-muted-foreground">Keep your access email somewhere safe. If you have trouble opening or downloading your book, contact Mesca CL.</p>
      </div>
    </main>
  );
}

function Unavailable() {
  return <main className="grid min-h-screen place-items-center bg-background px-5 text-foreground"><div className="max-w-md text-center"><h1 className="font-display text-2xl font-semibold">This book link is unavailable</h1><p className="mt-3 text-sm leading-6 text-muted-foreground">The link may have expired or may not have been activated yet. If your payment has been confirmed, request a fresh secure access link and include the email address and order reference used for your purchase.</p><Link href="/contact?category=general&request=I%20need%20help%20recovering%20access%20to%20a%20digital%20book.%20I%20will%20provide%20my%20order%20reference%20and%20purchase%20email." className="mt-4 inline-flex rounded-xl border border-border px-5 py-3 text-sm font-semibold">Request a fresh access link</Link><Link href="/books" className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">Browse books</Link></div></main>;
}
