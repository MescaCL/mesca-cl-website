'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Plus, Search, Trash2, Image as ImageIcon, Video as VideoIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';


async function fetchJsonSafe(url: string, init?: RequestInit): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    const res = await fetch(url, init);
    const ct = res.headers.get('content-type') ?? '';
    if (!ct.includes('application/json')) {
      const text = await res.text();
      return { ok: false, error: `Server returned non-JSON response (${res.status}): ${text.slice(0, 200)}` };
    }
    const data = await res.json();
    return {
      ok: res.ok,
      data,
      error: !res.ok
        ? (typeof data?.message === 'string' ? data.message : `Request failed (HTTP ${res.status}).`)
        : undefined,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Request failed.' };
  }
}

interface MediaFile {
  id: string;
  filename: string;
  original_name: string;
  file_url: string;
  file_type: string;
  file_size: number;
  alt_text: string | null;
  caption: string | null;
  description: string | null;
  uploaded_at: string;
}

export default function AdminMediaPage() {
  const [items, setItems] = useState<MediaFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await fetchJsonSafe('/api/admin/media');
      if (!result.ok) {
        setNotice(result.error ?? 'Could not load media.');
        return;
      }
      const payload = result.data as { data?: MediaFile[]; message?: string };
      setItems(payload.data ?? []);
    } catch {
      setNotice('Network error while loading media.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!query.trim()) return items;
    const needle = query.toLowerCase();
    return items.filter(
      (item) =>
        item.original_name.toLowerCase().includes(needle) ||
        item.filename.toLowerCase().includes(needle) ||
        item.file_type.toLowerCase().includes(needle)
    );
  }, [items, query]);

  const handleUpload = useCallback(async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setNotice('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const result = await fetchJsonSafe('/api/admin/media', { method: 'POST', body: formData });
      if (!result.ok) {
        setNotice(result.error ?? 'Could not upload media.');
        return;
      }
      const media = result.data?.media as MediaFile | undefined;
      if (media) setItems((prev) => [media, ...prev.filter((item) => item.id !== media.id)].slice(0, 100));
      setNotice('Media uploaded successfully.');
    } catch {
      setNotice('Network error while uploading media.');
    } finally {
      setUploading(false);
    }
  }, []);

  const isImage = (mime: string) => mime.startsWith('image/');
  const isVideo = (mime: string) => mime.startsWith('video/');

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleDelete = useCallback(async (id: string) => {
    setDeleting(id);
    try {
      const result = await fetchJsonSafe(`/api/admin/media?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
      if (!result.ok) {
        setNotice(result.error ?? 'Could not delete media.');
        return;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
    } catch {
      setNotice('Network error while deleting media.');
    } finally {
      setDeleting(null);
    }
  }, []);

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight">Media Library</h2>
            <p className="text-sm text-muted-foreground">
              Uploaded images and videos used across posts and pages.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search media…"
                className="pl-9 w-full sm:w-64"
                aria-label="Search media"
              />
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp,image/avif,video/mp4,video/webm,video/ogg"
              className="sr-only"
              aria-label="Choose media file to upload"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.currentTarget.value = '';
                void handleUpload(file);
              }}
            />
            <Button type="button" onClick={() => fileInputRef.current?.click()} disabled={uploading}>
              {uploading ? <Loader2 size={14} className="mr-2 animate-spin" /> : <Plus size={14} className="mr-2" />}
              {uploading ? 'Uploading…' : 'Upload media'}
            </Button>
          </div>
        </div>

        {notice && (
          <div className="rounded-md border border-border/80 bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
            {notice}
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-border/80 bg-card py-20 text-sm text-muted-foreground">
            <Loader2 size={16} className="animate-spin" />
            Loading…
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-20 text-center">
            <ImageIcon size={24} className="mx-auto text-muted-foreground/50" />
            <h3 className="mt-4 font-medium">No media uploaded yet</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Upload images and videos here or from supported content editors. Maximum file size: 4 MB.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {filtered.map((item) => {
              const image = isImage(item.file_type);
              const video = isVideo(item.file_type);
              const isDeleting = deleting === item.id;
              return (
                <div
                  key={item.id}
                  className="group rounded-xl border border-border/80 bg-card overflow-hidden hover:border-primary/50 transition-colors"
                >
                  <div className="aspect-video bg-muted/30 relative overflow-hidden">
                    {image ? (
                      <img
                        src={item.file_url}
                        alt={item.alt_text ?? item.original_name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : video ? (
                      <video
                        src={item.file_url}
                        className="w-full h-full object-cover"
                        muted
                        playsInline
                        preload="metadata"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center">
                        {isImage(item.file_type) ? <ImageIcon size={20} /> : <VideoIcon size={20} />}
                      </div>
                    )}
                    {isDeleting && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                        <Loader2 size={14} className="animate-spin text-white" />
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <p className="text-sm font-medium truncate" title={item.original_name}>
                      {item.original_name}
                    </p>
                    <p className="text-xs text-muted-foreground truncate" title={item.file_type}>
                      {item.file_type}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-xs font-mono text-muted-foreground">{formatSize(item.file_size)}</span>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        disabled={isDeleting}
                        className="h-7 w-7 rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                        aria-label="Delete media"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }
