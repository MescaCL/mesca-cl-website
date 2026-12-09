'use client';

import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Inbox, Loader2, Mail, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { classNames } from '@/components/ui/utils';

async function fetchJsonSafe(url: string, init?: RequestInit): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    const res = await fetch(url, init);
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.includes('application/json')) {
      const text = await res.text();
      return { ok: false, error: \`Server returned non-JSON response (\${res.status}): \${text.slice(0, 200)}\` };
    }
    const data = await res.json();
    return { ok: res.ok, data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Request failed.' };
  }
}

interface Message {
  id: string;
  name: string;
  email: string;
  subject: string | null;
  category: string | null;
  message: string;
  status: string;
  submitted_at: string;
}

const STATUS_FILTERS = ['all', 'new', 'read', 'replied', 'archived'];

const CATEGORY_LABELS: Record<string, string> = {
  collaboration: 'Collaboration',
  mentorship: 'Mentorship',
  hiring: 'Hiring / Freelance',
  speaking: 'Speaking / Event',
  general: 'General enquiry',
  book_request: 'Book request',
  book_suggestion: 'Book suggestion',
};

function getReplyText(category: string): string {
  switch (category) {
    case 'collaboration':
      return [
        'Thank you for reaching out about a possible collaboration. I appreciate you considering me.',
        'I would be glad to understand the idea and what you have in mind. If your message does not already cover them, please share the goals, expected scope, timeline and how you imagine I could contribute. That context will help me consider the opportunity properly.',
      ].join('\\n\\n');
    case 'mentorship':
      return [
        'Thank you for reaching out and sharing where you are in your journey. I appreciate your interest in learning from my experience.',
        'I may not be able to offer ongoing mentorship to everyone, but I will read through what you shared and respond as thoughtfully as I can. If there is one particular question or challenge you would most like help with, feel free to point me to it.',
      ].join('\\n\\n');
    case 'hiring':
      return [
        'Thank you for considering me and sharing this opportunity.',
        'I will review the role or project details you have provided. If they are not already included, please share the responsibilities, skills required, type of engagement and expected timeline so I can assess whether it is a good fit.',
      ].join('\\n\\n');
    case 'speaking':
      return [
        'Thank you for the invitation and for considering me. I appreciate it.',
        'I will review the event details you have shared. If they are not already included, please send the date, format or location, audience, proposed topic, expected contribution and any relevant logistics. That will help me consider the invitation and respond properly.',
      ].join('\\n\\n');
    case 'book_request':
      return [
        'Thank you for your interest in requesting a book or copy. I appreciate you reaching out.',
        'I will review the title, requested format and any location or delivery details you shared, then get back to you with availability and next steps. If any of those details are missing, you can include them in your reply.',
      ].join('\\n\\n');
    case 'book_suggestion':
      return [
        'Thank you for suggesting a book for the Mesca CL bookshelf. I appreciate the recommendation.',
        'I will consider it for future additions. If you have not already included it, I would also love to know what you found valuable about the book and why you think it belongs on the bookshelf.',
      ].join('\\n\\n');
    default:
      return [
        'Thank you for reaching out and taking the time to write. I appreciate you sharing this with me.',
        'I have read your message and will review what you have shared. If there is any important detail you would like to add, feel free to include it in your reply.',
      ].join('\\n\\n');
  }
}

function buildReplyEmail(message: Message): string {
  const category = (message.category ?? 'general').trim().toLowerCase();
  const categoryLabel = CATEGORY_LABELS[category] ?? 'General enquiry';
  const name = message.name.trim() || 'there';
  const originalSubject = message.subject?.trim();
  const subjectToReplyTo = originalSubject || \`Your \${categoryLabel.toLowerCase()} to Mesca CL\`;
  const subject = /^re\\s*:/i.test(subjectToReplyTo) ? subjectToReplyTo : \`Re: \${subjectToReplyTo}\`;
  const originalMessage = message.message.trim();
  const quotedMessage = originalMessage
    .split(/\\r?\\n/)
    .map((line) => \`> \${line}\`)
    .join('\\n');

  const body = [
    \`Hello \${name},\`,
    '',
    getReplyText(category),
    '',
    'For context, I have included your original message below:',
    '',
    quotedMessage,
    '',
    'Thank you,',
    'Mesca CL',
  ].join('\\n');

  return \`mailto:\${message.email.trim()}?subject=\${encodeURIComponent(subject)}&body=\${encodeURIComponent(body)}\`;
}

export function MessagesInbox() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState<Message | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const query = filter === 'all' ? '' : \`?status=\${filter}\`;
      const result = await fetchJsonSafe(\`/api/admin/contacts\${query}\`);
      if (!result.ok) {
        setError(result.error ?? 'Could not load messages.');
        return;
      }
      const payload = result.data as { data?: Message[]; message?: string };
      setMessages(payload.data ?? []);
    } catch {
      setError('Network error while loading messages.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateStatus = async (id: string, status: string) => {
    try {
      const response = await fetch('/api/admin/contacts', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      if (!response.ok) return;
      setMessages((prev) =>
        prev.map((message) => (message.id === id ? { ...message, status } : message))
      );
      setSelected((current) =>
        current && current.id === id ? { ...current, status } : current
      );
    } catch {
      setError('Network error while updating the message.');
    }
  };

  const remove = async (id: string) => {
    if (!window.confirm('Delete this message permanently?')) return;
    try {
      const response = await fetch(\`/api/admin/contacts?id=\${encodeURIComponent(id)}\`, {
        method: 'DELETE',
      });
      if (!response.ok) return;
      setMessages((prev) => prev.filter((message) => message.id !== id));
      setSelected(null);
    } catch {
      setError('Network error while deleting the message.');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Messages</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {messages.length} {messages.length === 1 ? 'message' : 'messages'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => {
                setFilter(status);
                setSelected(null);
              }}
              className={classNames(
                'rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition-colors',
                filter === status
                  ? 'border-primary/40 bg-primary/10 text-primary'
                  : 'border-border text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              {status}
            </button>
          ))}
        </div>
      </header>

      {error && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/8 px-4 py-2.5 text-sm text-destructive">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-border/80 bg-card py-16 text-sm text-muted-foreground">
          <Loader2 size={16} className="animate-spin" />
          Loading…
        </div>
      ) : messages.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-16 text-center">
          <Inbox className="mx-auto h-10 w-10 text-muted-foreground/50" />
          <p className="mt-4 text-sm text-muted-foreground">No messages in this view.</p>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-5">
          <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm lg:col-span-2">
            <ul className="divide-y divide-border/60">
              {messages.map((message) => (
                <li key={message.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(message);
                      if (message.status === 'new') void updateStatus(message.id, 'read');
                    }}
                    className={classNames(
                      'w-full px-5 py-4 text-left transition-colors hover:bg-muted/40',
                      selected?.id === message.id && 'bg-primary/5'
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{message.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {message.subject ?? message.email}
                        </p>
                      </div>
                      {message.status === 'new' && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                      )}
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                      {message.message}
                    </p>
                    <p className="mt-2 font-mono text-[10px] uppercase tracking-wide text-muted-foreground/70">
                      {format(new Date(message.submitted_at), 'd MMM yyyy, HH:mm')}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm lg:col-span-3">
            {!selected ? (
              <div className="flex h-full min-h-[18rem] flex-col items-center justify-center text-center">
                <Mail className="h-9 w-9 text-muted-foreground/40" />
                <p className="mt-3 text-sm text-muted-foreground">Select a message to read it.</p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold tracking-tight">
                      {selected.subject ?? 'No subject'}
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {selected.name} ·{' '}
                      <a href={\`mailto:\${selected.email}\`} className="text-primary hover:underline">
                        {selected.email}
                      </a>
                    </p>
                    {selected.category && (
                      <span className="mt-2 inline-block rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                        {CATEGORY_LABELS[selected.category.trim().toLowerCase()] ?? selected.category}
                      </span>
                    )}
                  </div>
                  <Button variant="destructive" size="sm" onClick={() => remove(selected.id)}>
                    <Trash2 size={14} />
                    Delete
                  </Button>
                </div>

                <p className="mt-6 whitespace-pre-wrap rounded-xl border border-border/70 bg-muted/30 p-4 text-sm leading-relaxed text-foreground/90">
                  {selected.message}
                </p>

                <div className="mt-6 flex flex-wrap gap-2">
                  {['new', 'read', 'replied', 'archived'].map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => updateStatus(selected.id, status)}
                      className={classNames(
                        'rounded-lg border px-3 py-1.5 text-xs font-medium capitalize transition-colors',
                        selected.status === status
                          ? 'border-primary/40 bg-primary/10 text-primary'
                          : 'border-border text-muted-foreground hover:bg-accent hover:text-foreground'
                      )}
                    >
                      Mark as {status}
                    </button>
                  ))}
                  <a
                    href={buildReplyEmail(selected)}
                    aria-label={\`Prepare an email reply to \${selected.name}\`}
                    className="inline-flex h-8 items-center gap-2 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                  >
                    <Mail size={14} />
                    Reply by email
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
