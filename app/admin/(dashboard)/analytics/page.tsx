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
  const response = await fetch(url, { cache: 'n¶»§q«^