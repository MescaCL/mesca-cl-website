'use client';

import { useState } from 'react';

interface Props {
  postId: string;
  onSubmitted?: () => void;
}

async function fetchJsonSafe(url: string, init?: RequestInit): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    const res = await fetch(url, init);
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.includes('application/json')) {
      const text = await res.text();
      return { ok: false, error: `Server returned non-JSON response (${res.status}): ${text.slice(0, 200)}` };
    }
    const data = await res.json();
    return { ok: res.ok, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Request failed.' };
  }
}

const fieldClassName = 'mt-1.5 w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground shadow-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 autofill:bg-card';

export function CommentsForm({ postId, onSubmitted }: Props) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const result = await fetchJsonSafe('/api/comments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ post_id: postId, author_name: name, author_email: email, content }),
      });
      if (!result.ok) throw new Error(result.error ?? 'Failed to submit.');
      setName('');
      setEmail('');
      setContent('');
      setSuccess('Thanks — your comment has been submitted and will appear after approval.');
      onSubmitted?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to submit comment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5">
      {error && <p className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive" role="alert">{error}</p>}
      {success && <p className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300" role="status">{success}</p>}
      <div>
        <label htmlFor="comment-author-name" className="block text-xs font-semibold text-foreground">Name</label>
        <input
          id="comment-author-name"
          type="text"
          autoComplete="name"
          placeholder="Your name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={fieldClassName}
          required
          maxLength={100}
        />
      </div>
      <div>
        <label htmlFor="comment-author-email" className="block text-xs font-semibold text-foreground">Email address</label>
        <input
          id="comment-author-email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={fieldClassName}
          required
          maxLength={150}
        />
        <p className="mt-1.5 text-xs text-muted-foreground">Your email address will not be displayed with your comment.</p>
      </div>
      <div>
        <label htmlFor="comment-content" className="block text-xs font-semibold text-foreground">Comment</label>
        <textarea
          id="comment-content"
          placeholder="Write your thoughts..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className={`${fieldClassName} min-h-[150px] resize-y leading-relaxed`}
          required
          maxLength={5000}
        />
      </div>
      <button type="submit" disabled={submitting} className="inline-flex items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
        {submitting ? 'Submitting…' : 'Submit comment'}
      </button>
    </form>
  );
}
