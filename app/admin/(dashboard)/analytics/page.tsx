'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

type Period = 'today' | 'yesterday' | '7d' | '30d' | 'month' | 'all' | 'custom';
interface AnalyticsData {
  timezone: string;
  pageViews: number;
  uniqueVisitors: number;
  pagesVisited: number;
  daily: Array<{ date: string; page_views: number; unique_visitors: number }>;
  pages: Array<{ path: string; page_views: number; unique_visitors: number; last_visited: string }>;
}

function lagosDate(offsetDays = 0): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const date = new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day) + offsetDays));
  return date.toISOString().slice(0, 10);
}

function initialRange(period: Period): { start: string; end: string } {
  const today = lagosDate();
  if (period === 'today') return { start: today, end: today };
  if (period === 'yesterday') return { start: lagosDate(-1), end: lagosDate(-1) };
  if (period === '7d') return { start: lagosDate(-6), end: today };
  if (period === 'month') return { start: `${today.slice(0, 7)}-01`, end: today };
  return { start: lagosDate(-29), end: today };
}

async function fetchAnalytics(url: string): Promise<AnalyticsData> {
  const response = await fetch(url, { cache: 'no-store' });
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) throw new Error(`Unexpected server response (${response.status}).`);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.message ?? 'Could not load analytics.');
  return payload as AnalyticsData;
}

const PRESETS: Array<{ value: Period; label: string }> = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: 'Last 7 days' },
  { value: '30d', label: 'Last 30 days' },
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All time' },
  { value: 'custom', label: 'Custom range' },
];

export default function AnalyticsDashboard() {
  const [period, setPeriod] = useState<Period>('30d');
  const [range, setRange] = useState(() => initialRange('30d'));
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const requestUrl = useMemo(() => {
    if (period === 'all') return '/api/analytics';
    if (period === 'custom' && (!range.start || !range.end)) return null;
    const selected = period === 'custom' ? range : initialRange(period);
    return `/api/analytics?start=${encodeURIComponent(selected.start)}&end=${encodeURIComponent(selected.end)}`;
  }, [period, range]);

  const load = useCallback(async () => {
    if (!requestUrl) return;
    setLoading(true);
    setError('');
    try {
      setData(await fetchAnalytics(requestUrl));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load analytics.');
    } finally {
      setLoading(false);
    }
  }, [requestUrl]);

  useEffect(() => { void load(); }, [load]);

  const choosePeriod = (next: Period) => {
    setPeriod(next);
    if (next !== 'all' && next !== 'custom') setRange(initialRange(next));
    if (next === 'custom' && !range.start) setRange(initialRange('30d'));
  };

  const maxDailyViews = Math.max(1, ...(data?.daily.map((item) => item.page_views) ?? [1]));
  const selectedRange = period === 'all' ? 'All recorded time' : period === 'custom' ? `${range.start || '…'} to ${range.end || '…'}` : `${initialRange(period).start} to ${initialRange(period).end}`;

  return (
    <div className="container py-10 md:py-14">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Website analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">Traffic and page performance · Africa/Lagos time</p>
        </div>
        <button type="button" onClick={() => void load()} className="rounded-lg border border-border px-3 py-2 text-sm font-medium hover:bg-accent">Refresh</button>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {PRESETS.map((item) => (
          <button key={item.value} type="button" onClick={() => choosePeriod(item.value)}
            className={`rounded-lg border px-3 py-2 text-sm transition-colors ${period === item.value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card hover:bg-accent'}`}>
            {item.label}
          </button>
        ))}
      </div>

      {period === 'custom' && (
        <div className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-border p-4">
          <label className="grid gap-1 text-sm">From<input type="date" value={range.start} max={range.end || undefined} onChange={(e) => setRange((prev) => ({ ...prev, start: e.target.value }))} className="rounded-md border border-input bg-background px-3 py-2" /></label>
          <label className="grid gap-1 text-sm">To<input type="date" value={range.end} min={range.start || undefined} max={lagosDate()} onChange={(e) => setRange((prev) => ({ ...prev, end: e.target.value }))} className="rounded-md border border-input bg-background px-3 py-2" /></label>
          <span className="text-xs text-muted-foreground">Dates are interpreted in Nigeria time.</span>
        </div>
      )}

      <p className="mb-4 text-xs text-muted-foreground">Showing: {selectedRange}</p>
      {error && <p role="alert" className="mb-5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[
          { label: 'Page views', value: data?.pageViews ?? 0, detail: 'Total pages loaded' },
          { label: 'Unique visitors', value: data?.uniqueVisitors ?? 0, detail: 'First-party anonymous visitor IDs' },
          { label: 'Pages visited', value: data?.pagesVisited ?? 0, detail: 'Distinct page paths' },
        ].map((metric) => (
          <div key={metric.label} className="rounded-xl border border-border bg-card p-5">
            <p className="text-sm text-muted-foreground">{metric.label}</p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums">{loading ? '—' : metric.value.toLocaleString()}</p>
            <p className="mt-1 text-xs text-muted-foreground">{metric.detail}</p>
          </div>
        ))}
      </div>

      <section className="mb-8 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Daily traffic</h2>
        <p className="mb-5 mt-1 text-xs text-muted-foreground">Page views by Nigerian calendar date</p>
        {loading ? <p className="text-sm text-muted-foreground">Loading…</p> : data?.daily.length ? (
          <div className="space-y-3">
            {data.daily.map((day) => (
              <div key={day.date} className="grid grid-cols-[90px_1fr_64px] items-center gap-3 text-xs">
                <span className="text-muted-foreground">{new Date(`${day.date}T12:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}</span>
                <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(2, (day.page_views / maxDailyViews) * 100)}%` }} /></div>
                <span className="text-right font-medium tabular-nums">{day.page_views.toLocaleString()}</span>
              </div>
            ))}
          </div>
        ) : <p className="text-sm text-muted-foreground">No page views in this period.</p>}
      </section>

      <section className="overflow-hidden rounded-xl border border-border bg-card">
        <div className="border-b border-border p-5"><h2 className="font-display text-lg font-semibold">Most visited pages</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="px-5 py-3 font-medium">Page</th><th className="px-5 py-3 font-medium">Views</th><th className="px-5 py-3 font-medium">Visitors</th><th className="px-5 py-3 font-medium">Last visited</th></tr></thead>
            <tbody>
              {data?.pages.map((page) => <tr key={page.path} className="border-t border-border"><td className="px-5 py-3 font-medium">{page.path}</td><td className="px-5 py-3 tabular-nums">{page.page_views.toLocaleString()}</td><td className="px-5 py-3 tabular-nums">{page.unique_visitors.toLocaleString()}</td><td className="px-5 py-3 text-muted-foreground">{page.last_visited ? new Date(`${page.last_visited.replace(' ', 'T')}Z`).toLocaleString() : '—'}</td></tr>)}
              {!loading && !data?.pages.length && <tr><td colSpan={4} className="px-5 py-8 text-center text-muted-foreground">No page views recorded for this period.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="mt-5 text-xs text-muted-foreground">Visitor identification is anonymous and first-party. Historical page views collected before this upgrade may not include a unique visitor ID, so visitor totals are available from this release onward.</p>
    </div>
  );
}
