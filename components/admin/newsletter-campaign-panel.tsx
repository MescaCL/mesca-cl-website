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
      setConfigured(Boolean¶»§q«^