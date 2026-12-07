'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

async function fetchJsonSafe(url: string, init?: RequestInit): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    const isFormData = init?.body instanceof FormData;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (init?.headers) {
      if (init.headers instanceof Headers) {
        init.headers.forEach((value, key) => { headers[key] = value; });
      } else {
        Object.assign(headers, init.headers);
      }
    }
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(url, { ...init, headers });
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
        ? (typeof data?.message === 'string'
            ? data.message
            : typeof data?.detail === 'string'
              ? data.detail
              : `Request failed (HTTP ${res.status}).`)
        : undefined,
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Request failed.' };
  }
}

interface CtaBandConfig { heading: string; description: string; }
interface FooterLink { href: string; label: string; }
interface PageMetadata { eyebrow: string; title: string; description: string; }
type HomepageSectionKey = 'featured_work' | 'now_building' | 'journey_preview' | 'latest_writing';
const PUBLIC_COPY_FIELDS: Array<{ key: string; label: string; multiline?: boolean }> = [
  { key: 'public_contact_email', label: 'Public contact email' },
  { key: 'footer_newsletter_heading', label: 'Footer newsletter heading' },
  { key: 'footer_newsletter_description', label: 'Footer newsletter description', multiline: true },
  { key: 'footer_explore_heading', label: 'Footer explore heading' },
  { key: 'footer_contact_heading', label: 'Footer contact heading' },
  { key: 'footer_copyright_suffix', label: 'Footer copyright text' },
  { key: 'about_story_heading', label: 'About story heading' },
  { key: 'about_details_heading', label: 'About details heading' },
  { key: 'about_social_heading', label: 'About social links heading' },
  { key: 'contact_form_heading', label: 'Contact form heading' },
  { key: 'contact_form_description', label: 'Contact form description', multiline: true },
  { key: 'contact_direct_heading', label: 'Contact details heading' },
  { key: 'contact_email_label', label: 'Contact email label' },
  { key: 'contact_phone_label', label: 'Contact phone label' },
  { key: 'contact_whatsapp_label', label: 'Contact WhatsApp label' },
  { key: 'contact_location_label', label: 'Contact location label' },
  { key: 'contact_response_time_label', label: 'Contact response-time label' },
  { key: 'cta_band_button_label', label: 'Homepage CTA button label' },
  { key: 'header_contact_button_label', label: 'Header contact button label' },
  { key: 'homepage_stats_projects_label', label: 'Homepage projects statistic label' },
  { key: 'homepage_stats_posts_label', label: 'Homepage posts statistic label' },
  { key: 'homepage_stats_milestones_label', label: 'Homepage milestones statistic label' },
  { key: 'homepage_stats_years_label', label: 'Homepage years statistic label' },
  { key: 'projects_filter_label', label: 'Projects filter label' },
  { key: 'projects_empty_heading', label: 'Projects empty-state heading' },
  { key: 'projects_empty_description', label: 'Projects empty-state description', multiline: true },
  { key: 'blog_empty_heading', label: 'Articles empty-state heading' },
  { key: 'blog_empty_description', label: 'Articles empty-state description', multiline: true },
  { key: 'blog_read_article_label', label: 'Read article link label' },
  { key: 'books_empty_heading', label: 'Books empty-state heading' },
  { key: 'books_empty_description', label: 'Books empty-state description', multiline: true },
  { key: 'books_explore_book_label', label: 'Explore book link label' },
  { key: 'journey_empty_heading', label: 'Journey empty-state heading' },
  { key: 'journey_empty_description', label: 'Journey empty-state description', multiline: true },
  { key: 'journey_chapter_heading', label: 'Journey current-chapter heading' },
  { key: 'journey_chapter_description', label: 'Journey current-chapter description', multiline: true },
  { key: 'support_empty_heading', label: 'Support empty-state heading' },
  { key: 'support_empty_description', label: 'Support empty-state description', multiline: true },
];

const HOMEPAGE_SECTION_LABELS: { key: HomepageSectionKey; label: string }[] = [
  { key: 'featured_work', label: 'Featured work' },
  { key: 'now_building', label: 'Now building' },
  { key: 'journey_preview', label: 'Journey preview' },
  { key: 'latest_writing', label: 'Latest writing' },
];

export default function AdminCmsSettingsPage() {
  const [ctaBand, setCtaBand] = useState<CtaBandConfig>({ heading: '', description: '' });
  const [footerLinks, setFooterLinks] = useState<FooterLink[]>([]);
  const [pageMeta, setPageMeta] = useState<Record<string, PageMetadata>>({});
  const [homepageCopy, setHomepageCopy] = useState<Record<HomepageSectionKey, PageMetadata>>({} as Record<HomepageSectionKey, PageMetadata>);
  const [contactResponseTime, setContactResponseTime] = useState('');
  const [privacyPolicy, setPrivacyPolicy] = useState('');
  const [termsOfService, setTermsOfService] = useState('');
  const [publicCopy, setPublicCopy] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ctaRes, footerRes, aboutRes, supportRes, blogRes, projectsRes, contactRes, journeyRes, booksRes, crtRes, homepageCopyRes, settingsRes] = await Promise.all([
        fetchJsonSafe('/api/admin/cms-content?section=cta-band'),
        fetchJsonSafe('/api/admin/cms-content?section=footer-links'),
        fetchJsonSafe('/api/admin/cms-content?section=page-metadata&page=about'),
        fetchJsonSafe('/api/admin/cms-content?section=page-metadata&page=support'),
        fetchJsonSafe('/api/admin/cms-content?section=page-metadata&page=blog'),
        fetchJsonSafe('/api/admin/cms-content?section=page-metadata&page=projects'),
        fetchJsonSafe('/api/admin/cms-content?section=page-metadata&page=contact'),
        fetchJsonSafe('/api/admin/cms-content?section=page-metadata&page=journey'),
        fetchJsonSafe('/api/admin/cms-content?section=page-metadata&page=books'),
        fetchJsonSafe('/api/admin/cms-content?section=contact-response-time'),
        fetchJsonSafe('/api/admin/cms-content?section=homepage-section-copy'),
        fetchJsonSafe('/api/admin/settings'),
      ]);

      if (ctaRes.ok) setCtaBand(ctaRes.data.data ?? { heading: '', description: '' });
      if (footerRes.ok) setFooterLinks(footerRes.data.data?.links ?? []);
      if (aboutRes.ok) setPageMeta((prev) => ({ ...prev, about: aboutRes.data.data ?? {} as PageMetadata }));
      if (supportRes.ok) setPageMeta((prev) => ({ ...prev, support: supportRes.data.data ?? {} as PageMetadata }));
      if (blogRes.ok) setPageMeta((prev) => ({ ...prev, blog: blogRes.data.data ?? {} as PageMetadata }));
      if (projectsRes.ok) setPageMeta((prev) => ({ ...prev, projects: projectsRes.data.data ?? {} as PageMetadata }));
      if (contactRes.ok) setPageMeta((prev) => ({ ...prev, contact: contactRes.data.data ?? {} as PageMetadata }));
      if (journeyRes.ok) setPageMeta((prev) => ({ ...prev, journey: journeyRes.data.data ?? {} as PageMetadata }));
      if (booksRes.ok) setPageMeta((prev) => ({ ...prev, books: booksRes.data.data ?? {} as PageMetadata }));
      if (crtRes.ok) setContactResponseTime(crtRes.data.data?.time ?? '');
      if (homepageCopyRes.ok) setHomepageCopy(homepageCopyRes.data.data ?? {});
      if (settingsRes.ok) {
        const settings = settingsRes.data.data ?? [];
        setPrivacyPolicy(settings.find((item: { key: string }) => item.key === 'privacy_policy_content')?.value ?? '');
        setTermsOfService(settings.find((item: { key: string }) => item.key === 'terms_of_service_content')?.value ?? '');
        const copy: Record<string, string> = {};
        PUBLIC_COPY_FIELDS.forEach(({ key }) => {
          const savedValue = settings.find((item: { key: string }) => item.key === key)?.value ?? '';
          copy[key] = savedValue || (key === 'cta_band_button_label' || key === 'header_contact_button_label' ? "Let's talk" : '');
        });
        setPublicCopy(copy);
      }
    } catch {
      setError('Failed to load CMS settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const saveCtaBand = useCallback(async () => {
    setSaving('cta-band');
    setNotice('');
    setError('');
    try {
      const result = await fetchJsonSafe('/api/admin/cms-content', {
        method: 'POST',
        body: JSON.stringify({ section: 'cta-band', ...ctaBand }),
      });
      if (!result.ok) throw new Error(result.error ?? 'Failed to save CTA band.');
      setNotice('CTA band saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save CTA band.');
    } finally {
      setSaving(null);
    }
  }, [ctaBand]);

  const saveFooterLinks = useCallback(async () => {
    setSaving('footer-links');
    setNotice('');
    setError('');
    try {
      const result = await fetchJsonSafe('/api/admin/cms-content', {
        method: 'POST',
        body: JSON.stringify({ section: 'footer-links', links: footerLinks }),
      });
      if (!result.ok) throw new Error(result.error ?? 'Failed to save footer links.');
      setNotice('Footer links saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save footer links.');
    } finally {
      setSaving(null);
    }
  }, [footerLinks]);

  const savePageMeta = useCallback(async (page: string) => {
    setSaving(page);
    setNotice('');
    setError('');
    try {
      const result = await fetchJsonSafe('/api/admin/cms-content', {
        method: 'POST',
        body: JSON.stringify({ section: 'page-metadata', page, ...pageMeta[page] }),
      });
      if (!result.ok) throw new Error(result.error ?? `Failed to save ${page} metadata.`);
      setNotice(`${page} metadata saved.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : `Failed to save ${page} metadata.`);
    } finally {
      setSaving(null);
    }
  }, [pageMeta]);

  const saveHomepageCopy = useCallback(async (key: HomepageSectionKey) => {
    setSaving(key);
    setNotice('');
    setError('');
    try {
      const result = await fetchJsonSafe('/api/admin/cms-content', {
        method: 'POST',
        body: JSON.stringify({ section: 'homepage-section-copy', key, ...homepageCopy[key] }),
      });
      if (!result.ok) throw new Error(result.error ?? `Failed to save ${key} section.`);
      setNotice(`${HOMEPAGE_SECTION_LABELS.find((item) => item.key === key)?.label ?? key} section saved.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : `Failed to save ${key} section.`);
    } finally {
      setSaving(null);
    }
  }, [homepageCopy]);

  const saveContactResponseTime = useCallback(async () => {
    setSaving('contact-response-time');
    setNotice('');
    setError('');
    try {
      const result = await fetchJsonSafe('/api/admin/cms-content', {
        method: 'POST',
        body: JSON.stringify({ section: 'contact-response-time', time: contactResponseTime }),
      });
      if (!result.ok) throw new Error(result.error ?? 'Failed to save response time.');
      setNotice('Contact response time saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save response time.');
    } finally {
      setSaving(null);
    }
  }, [contactResponseTime]);

  const saveLegalPages = useCallback(async () => {
    setSaving('legal-pages');
    setNotice('');
    setError('');
    try {
      for (const [key, value] of [
        ['privacy_policy_content', privacyPolicy],
        ['terms_of_service_content', termsOfService],
      ]) {
        const result = await fetchJsonSafe('/api/admin/settings', {
          method: 'POST',
          body: JSON.stringify({ key, value, category: 'general' }),
        });
        if (!result.ok) throw new Error(result.error ?? 'Could not save legal pages.');
      }
      setNotice('Legal pages saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save legal pages.');
    } finally {
      setSaving(null);
    }
  }, [privacyPolicy, termsOfService]);

  const savePublicCopy = useCallback(async () => {
    setSaving('public-copy');
    setNotice('');
    setError('');
    try {
      for (const { key } of PUBLIC_COPY_FIELDS) {
        const result = await fetchJsonSafe('/api/admin/settings', {
          method: 'POST',
          body: JSON.stringify({ key, value: publicCopy[key] ?? '', category: 'general' }),
        });
        if (!result.ok) throw new Error(result.error ?? `Could not save ${key}.`);
      }
      setNotice('Public section copy saved.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save public section copy.');
    } finally {
      setSaving(null);
    }
  }, [publicCopy]);

  const addFooterLink = () => {
    setFooterLinks([...footerLinks, { href: '', label: '' }]);
  };

  const removeFooterLink = (index: number) => {
    setFooterLinks(footerLinks.filter((_, i) => i !== index));
  };

  const updateFooterLink = (index: number, field: 'href' | 'label', value: string) => {
    const next = [...footerLinks];
    next[index] = { ...next[index], [field]: value };
    setFooterLinks(next);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        Loading CMS settings…
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">CMS Content Settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage public-facing text content that appears across the website.
        </p>
      </div>

      {notice && <p className="text-sm text-emerald-600">{notice}</p>}
      {error && <p className="text-sm text-destructive">{error}</p>}

      <Card>
        <CardHeader>
          <CardTitle>Homepage CTA Band</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="cta-heading">Heading</Label>
              <Input
                id="cta-heading"
                value={ctaBand.heading}
                onChange={(e) => setCtaBand((prev) => ({ ...prev, heading: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cta-description">Description</Label>
              <Textarea
                id="cta-description"
                value={ctaBand.description}
                onChange={(e) => setCtaBand((prev) => ({ ...prev, description: e.target.value }))}
                rows={3}
              />
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <Button onClick={saveCtaBand} disabled={saving === 'cta-band'}>
              {saving === 'cta-band' ? 'Saving…' : 'Save CTA Band'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>Homepage Section Headings</CardTitle>
          <p className="text-sm text-muted-foreground">Edit the headings and descriptions for the featured work, current focus, journey and writing sections.</p>
        </CardHeader>
        <CardContent className="space-y-7">
          {HOMEPAGE_SECTION_LABELS.map(({ key, label }) => {
            const copy = homepageCopy[key] ?? { eyebrow: '', title: '', description: '' };
            return (
              <div key={key} className="border-b pb-6 last:border-0 last:pb-0">
                <h3 className="font-medium">{label}</h3>
                <div className="mt-3 grid gap-3 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label htmlFor={`home-copy-eyebrow-${key}`}>Eyebrow</Label>
                    <Input id={`home-copy-eyebrow-${key}`} value={copy.eyebrow} onChange={(e) => setHomepageCopy((prev) => ({ ...prev, [key]: { ...prev[key], eyebrow: e.target.value } }))} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`home-copy-title-${key}`}>Title</Label>
                    <Input id={`home-copy-title-${key}`} value={copy.title} onChange={(e) => setHomepageCopy((prev) => ({ ...prev, [key]: { ...prev[key], title: e.target.value } }))} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`home-copy-description-${key}`}>Description</Label>
                    <Textarea id={`home-copy-description-${key}`} rows={2} value={copy.description} onChange={(e) => setHomepageCopy((prev) => ({ ...prev, [key]: { ...prev[key], description: e.target.value } }))} />
                  </div>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button onClick={() => saveHomepageCopy(key)} disabled={saving === key}>
                    {saving === key ? 'Saving…' : 'Save section'}
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>Page Metadata (About, Support, Blog, Projects, Contact, Journey, Books)</CardTitle>
        </CardHeader>
        <CardContent>
          {['about', 'support', 'blog', 'projects', 'contact', 'journey', 'books'].map((page) => {
            const meta = pageMeta[page] ?? { eyebrow: '', title: '', description: '' };
            return (
              <div key={page} className="border-b pb-6 last:border-0 last:pb-0">
                <h3 className="font-medium">{page.charAt(0).toUpperCase() + page.slice(1)}</h3>
                <div className="grid gap-3 md:grid-cols-3 mt-3">
                  <div className="space-y-2">
                    <Label htmlFor={`meta-eyebrow-${page}`}>Eyebrow</Label>
                    <Input
                      id={`meta-eyebrow-${page}`}
                      value={meta.eyebrow}
                      onChange={(e) =>
                        setPageMeta((prev) => ({
                          ...prev,
                          [page]: { ...prev[page], eyebrow: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`meta-title-${page}`}>Title</Label>
                    <Input
                      id={`meta-title-${page}`}
                      value={meta.title}
                      onChange={(e) =>
                        setPageMeta((prev) => ({
                          ...prev,
                          [page]: { ...prev[page], title: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`meta-description-${page}`}>Description</Label>
                    <Textarea
                      id={`meta-description-${page}`}
                      value={meta.description}
                      onChange={(e) =>
                        setPageMeta((prev) => ({
                          ...prev,
                          [page]: { ...prev[page], description: e.target.value },
                        }))
                      }
                      rows={2}
                    />
                  </div>
                </div>
                <div className="mt-3 flex justify-end">
                  <Button
                    onClick={() => savePageMeta(page)}
                    disabled={saving === page}
                  >
                    {saving === page ? 'Saving…' : 'Save'}
                  </Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>Legal Pages</CardTitle>
          <p className="text-sm text-muted-foreground">Only the text saved here is shown on the public Privacy and Terms pages. Empty content stays unpublished.</p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="privacy-policy-content">Privacy Policy</Label>
            <Textarea id="privacy-policy-content" rows={12} value={privacyPolicy} onChange={(e) => setPrivacyPolicy(e.target.value)} placeholder="Write the privacy policy you want visitors to see." />
          </div>
          <div className="space-y-2">
            <Label htmlFor="terms-of-service-content">Terms of Service</Label>
            <Textarea id="terms-of-service-content" rows={12} value={termsOfService} onChange={(e) => setTermsOfService(e.target.value)} placeholder="Write the terms you want visitors to see." />
          </div>
          <div className="flex justify-end">
            <Button onClick={saveLegalPages} disabled={saving === 'legal-pages'}>
              {saving === 'legal-pages' ? 'Saving…' : 'Save legal pages'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>Additional Public Copy</CardTitle>
          <p className="text-sm text-muted-foreground">Edit supporting headings, labels and short descriptions used across the footer, About, Contact and homepage. Blank fields are not shown publicly.</p>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            {PUBLIC_COPY_FIELDS.map((field) => (
              <div key={field.key} className="space-y-2">
                <Label htmlFor={field.key}>{field.label}</Label>
                {field.multiline ? (
                  <Textarea
                    id={field.key}
                    rows={3}
                    value={publicCopy[field.key] ?? ''}
                    onChange={(e) => setPublicCopy((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  />
                ) : (
                  <Input
                    id={field.key}
                    value={publicCopy[field.key] ?? ''}
                    onChange={(e) => setPublicCopy((prev) => ({ ...prev, [field.key]: e.target.value }))}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <Button onClick={savePublicCopy} disabled={saving === 'public-copy'}>
              {saving === 'public-copy' ? 'Saving…' : 'Save public copy'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>Contact Page Response Time</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <Label htmlFor="contact-response-time">Response time text</Label>
            <Input
              id="contact-response-time"
              value={contactResponseTime}
              onChange={(e) => setContactResponseTime(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Displayed on the contact page under contact details.
            </p>
          </div>
          <div className="mt-4 flex justify-end">
            <Button onClick={saveContactResponseTime} disabled={saving === 'contact-response-time'}>
              {saving === 'contact-response-time' ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}