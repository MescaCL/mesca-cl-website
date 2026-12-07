import { getNewsletterSubscribers } from '@/lib/data';
import { getDatabase } from '@/lib/db';
import type { NewsletterSubscriber } from '@/types';
import { getSession } from '@/lib/session';
import { NewsletterCampaignPanel } from '@/components/admin/newsletter-campaign-panel';

export const dynamic = 'force-dynamic';

function getSubscriberTitle(status: string | undefined): string {
  if (!status) return 'All subscribers';
  if (status === 'unsubscribed') return 'Unsubscribed';
  return `Active subscribers (${status})`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export default async function AdminNewsletterPage() {
  const session = await getSession();
  if (!session?.userId) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-center text-red-700">
          <p>You must be logged in to view subscribers.</p>
        </div>
      </div>
    );
  }

  const conn = await getDatabase();
  try {
    const all = await conn.prepare('SELECT * FROM newsletter_subscribers ORDER BY subscribed_at DESC').all() as NewsletterSubscriber[];
    const active = await conn.prepare('SELECT COUNT(*) as count FROM newsletter_subscribers WHERE status = ?').get('active') as { count: number };
    const unsubscribed = await conn.prepare('SELECT COUNT(*) as count FROM newsletter_subscrib¶»§q«^