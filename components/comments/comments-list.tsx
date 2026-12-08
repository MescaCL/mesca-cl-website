'use client';

import { useState, useEffect, useCallback } from 'react';
import type { Comment } from '@/types';

type CommentDisplay = Pick<Comment, 'id' | 'author_name' | 'content' | 'status' | 'created_at'>;

interface Props {
  postId: string;
  initialComments: CommentDisplay[];
  approvedOnly: boolean;
  publicMode?: boolean;
}

const STATUS_LABEL: Record<string, string> = {
  approved: 'Approved',
  pending: 'Pending',
  rejected: 'Rejected',
};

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

export function CommentsList({ postId, initialComments, approvedOnly, publicMode = false }: Props) {
  const [comments, setComments] = useState<CommentDisplay[]>(initialComments);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchComments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (!publicMode) params.set('status', approvedOnly ? 'approved' : 'pending');
      params.set('post_id', postId);
      const endpoint = publicMode ? '/api/comments' : '/api/admin/comments';
      const result = await fetchJsonSafe(`${endpoint}?${params.toString()}`, { cache: 'no-store' });
      if (!result.ok) {
        throw new Error(result.error ?? 'Failed to load comments.');
      }
      const data = result.data;
      setComments(data?.data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load comments.');
    } finally {
      setLoading(false);
    }
  }, [postId, approvedOnly, publicMode]);

  useEffect(() => {
    fetchComments();
  }, [fetchComments]);

  const approve = async (id: string) => {
    setLoading(true);
    try {
      const result = await fetchJsonSafe('/api/admin/comments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: 'approved' }),
      });
      if (!result.ok) {
        throw new Error(result.error ?? 'Failed to approve.');
      }
      await fetchComments();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to approve comment.');
    } finally {
      setLoading(false);
    }
  };

  const reject = async (id: string) => {
    setLoading(true);
    try {
      const result = await fetchJsonSafe('/api/admin/comments', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status: 'rejected' }),
      });
      if (!result.ok) {
        throw new Error(result.error ?? 'Failed to reject comment.');
      }
      await fetchComments();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to reject comment.');
    } finally {
      setLoading(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this comment?')) return;
    setLoading(true);
    try {
      const result = await fetchJsonSafe(`/api/admin/comments?id=${id}`, {
        method: 'DELETE',
        headers: {},
      });
      if (!result.ok) {
        throw new Error(result.error ?? 'Failed to delete.');
      }
      await fetchComments();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete comment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h3 className="mb-4 text-lg font-semibold text-foreground">{publicMode ? 'The conversation' : 'Comments'} <span className="text-sm font-normal text-muted-foreground">({comments.length})</span></h3>
      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
      {loading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {!loading && comments.length === 0 && <p className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">No comments yet. Be the first to share a thought.</p>}
      <ul className="space-y-3">
        {comments.map((c) => (
          <li key={c.id} className="rounded-2xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">{c.author_name}</p>
                <p className="mt-1 text-xs text-muted-foreground">{c.created_at}</p>
              </div>
              {!publicMode && <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">{STATUS_LABEL[c.status]}</span>}
            </div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-foreground/85">{c.content}</p>
            {!publicMode && !approvedOnly && c.status === 'pending' && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">
                <button
                  onClick={() => approve(c.id)}
                  disabled={loading}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  Approve
                </button>
                <button
                  onClick={() => reject(c.id)}
                  disabled={loading}
                  className="rounded-lg border border-destructive/30 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50"
                >
                  Reject
                </button>
                <button
                  onClick={() => remove(c.id)}
                  disabled={loading}
                  className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted-foreground hover:bg-muted disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
