'use client';

import { useCallback, useEffect, useState } from 'react';

type Post = { id: string; title: string; slug: string; status: string; post_type: string; excerpt?: string | null };

export function NewsletterCampaignPanel() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [postId, setPostId] = useState('');
  const [configured, setConfigured] = useState(false);
  const [sender, setSender] = useState<string | null>(null);
  const [subscriberCount, setSubscriberCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [postResponse, newsletterResponse] = await Promise.all([fetch('/api/admin/posts', { cache: 'no-store' }), fetch('/api/admin/newsletter', { cache: 'no-store' })]);
      const [postPayload, newsletterPayload] = await Promise.all([postResponse.json(), newsletterResponse.json()]);
      if (!postResponse.ok) throw new Error(postPayload?.message ?? 'Could not load published posts.');
      if (!newsletterResponse.ok) throw new Error(newsletterPayload?.message ?? 'Could not load newsletter settings.');
      const published = (postPayload.data ?? []).filter((post: Post) => post.status === 'published');
      setPosts(published);
      if (!postId && published[0]) setPostId(published[0].id);
      setConfigured(Boolean(newsletterPayload.emailDeliveryConfigured));
      setSender(newsletterPayload.emailSender ?? null);
      setSubscriberCount((newsletterPayload.data ?? []).filter((subscriber: { status: string }) => subscriber.status === 'active').length);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load newsletter tools.'); }
    finally { setLoading(false); }
  }, [postId]);

  useEffect(() => { void load(); }, [load]);

  async function send() {
    if (!postId) return;
    if (!window.confirm(`Send this post to ${subscriberCount} confirmed subscribers? This cannot be undone.`)) return;
    setSending(true); setMessage(''); setError('');
    try {
      const response = await fetch('/api/admin/newsletter', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ postId }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message ?? 'Newsletter send failed.');
      setMessage(payload.message);
    } catch (err) { setError(err instanceof Error ? err.message : 'Newsletter send failed.'); }
    finally { setSending(false); }
  }

  return (
    <section className="mb-8 rounded-xl border border-border bg-card p-5">
      <h2 className="font-display text-lg font-semibold">Announce a published post</h2>
      <p className="mt-1 text-sm text-muted-foreground">Publishing a post does not automatically email subscribers. Choose a published post here when you want to send an announcement.</p>
      {loading ? <p className="mt-4 text-sm text-muted-foreground">Loading newsletter settings…</p> : (
        <>
          <div className="mt-4 rounded-lg border border-border bg-muted/20 p-3 text-sm">
            <p><strong>{subscriberCount}</strong> confirmed subscribers</p>
            {configured ? <p className="mt-1 text-xs text-muted-foreground">Email sender: {sender}</p> : <p className="mt-1 text-xs text-amber-700">Email delivery is not configured yet. Add RESEND_API_KEY and RESEND_FROM_EMAIL to the Vercel project, using a verified sender address.</p>}
          </div>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <select value={postId} onChange={(event) => setPostId(event.target.value)} className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm">
              {posts.length ? posts.map((post) => <option key={post.id} value={post.id}>{post.title}</option>) : <option value="">No published posts</option>}
            </select>
            <button type="button" onClick={() => void send()} disabled={!configured || !postId || !subscriberCount || sending} className="h-10 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">{sending ? 'Sending…' : 'Send newsletter'}</button>
          </div>
        </>
      )}
      {message && <p role="status" className="mt-3 rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">{message}</p>}
      {error && <p role="alert" className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
    </section>
  );
}
