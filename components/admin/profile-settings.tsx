'use client';

import { useEffect, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ImagePicker } from '@/components/admin/image-picker';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';

interface ProfileForm {
  brand_name: string;
  full_name: string;
  headline: string;
  supporting_statement: string;
  short_bio: string;
  full_bio: string;
  email: string;
  phone_number: string;
  whatsapp_number: string;
  call_button_label: string;
  whatsapp_button_label: string;
  whatsapp_preset_message: string;
  location: string;
  call_button_visible: boolean;
  whatsapp_button_visible: boolean;
  profile_image_url: string | null;
  profile_image_alt: string | null;
  hero_eyebrow: string;
  hero_primary_cta_label: string;
  hero_primary_cta_url: string;
  hero_secondary_cta_label: string;
  hero_secondary_cta_url: string;
}

const EMPTY: ProfileForm = {
  brand_name: 'Mesca CL',
  full_name: '',
  headline: '',
  supporting_statement: '',
  short_bio: '',
  full_bio: '',
  email: '',
  phone_number: '',
  whatsapp_number: '',
  call_button_label: 'Call Mesca',
  whatsapp_button_label: 'Chat on WhatsApp',
  whatsapp_preset_message: '',
  location: '',
  call_button_visible: false,
  whatsapp_button_visible: false,
  profile_image_url: null,
  profile_image_alt: '',
  hero_eyebrow: '',
  hero_primary_cta_label: 'View my work',
  hero_primary_cta_url: '/projects',
  hero_secondary_cta_label: 'Start a conversation',
  hero_secondary_cta_url: '/contact',
};

/** Fetch JSON safely: never throws on non-JSON (HTML) responses. */
async function fetchJsonSafe(url: string, init?: RequestInit): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    const isFormData = init?.body instanceof FormData;
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (init?.headers) {
      if (init.headers instanceof Headers) {
        init.headers.forEach((value, key) => {
          headers[key] = value;
        });
      } else {
        Object.assign(headers, init.headers);
      }
    }
    // Never set Content-Type for FormData — the browser must supply
    // multipart/form-data with its own boundary.
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(url, {
      ...init,
      headers,
    });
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

export function ProfileSettings() {
  const [form, setForm] = useState<ProfileForm>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoNotice, setPhotoNotice] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!pendingPhoto) {
      setPhotoPreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(pendingPhoto);
    setPhotoPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [pendingPhoto]);

  useEffect(() => {
    const load = async () => {
      try {
        const result = await fetchJsonSafe('/api/admin/profile');
        if (!result.ok) {
          setError(result.error ?? 'Could not load the profile.');
          return;
        }
        const payload = result.data as {
          data?: Record<string, unknown> | null;
          message?: string;
        };
        if (payload.data) {
          const data = payload.data as unknown as ProfileForm;
          setForm({
            brand_name: String(data.brand_name ?? ''),
            full_name: String(data.full_name ?? ''),
            headline: String(data.headline ?? ''),
            supporting_statement: String(data.supporting_statement ?? ''),
            short_bio: String(data.short_bio ?? ''),
            full_bio: String(data.full_bio ?? ''),
            email: PUBLIC_CONTACT_EMAIL,
            phone_number: String(data.phone_number ?? ''),
            whatsapp_number: String(data.whatsapp_number ?? ''),
            call_button_label: String(data.call_button_label ?? ''),
            whatsapp_button_label: String(data.whatsapp_button_label ?? ''),
            whatsapp_preset_message: String(data.whatsapp_preset_message ?? ''),
            location: String(data.location ?? ''),
            call_button_visible: Number(data.call_button_visible) === 1,
            whatsapp_button_visible: Number(data.whatsapp_button_visible) === 1,
            profile_image_url: data.profile_image_url ?? null,
            profile_image_alt: data.profile_image_alt ?? '',
            hero_eyebrow: String(data.hero_eyebrow ?? ''),
            hero_primary_cta_label: String(data.hero_primary_cta_label ?? ''),
            hero_primary_cta_url: String(data.hero_primary_cta_url ?? ''),
            hero_secondary_cta_label: String(data.hero_secondary_cta_label ?? ''),
            hero_secondary_cta_url: String(data.hero_secondary_cta_url ?? ''),
          });
        }
      } catch {
        setError('Network error while loading the profile.');
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, []);

  const set = (key: keyof ProfileForm, value: string | boolean | null) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const save = async () => {
    setSaving(true);
    setNotice('');
    setError('');

    try {
      const body: Record<string, unknown> = {
        ...form,
        email: PUBLIC_CONTACT_EMAIL,
        call_button_visible: form.call_button_visible ? 1 : 0,
        whatsapp_button_visible: form.whatsapp_button_visible ? 1 : 0,
      };
      // The landing-page photo has its own explicit save action. Never let
      // the general profile form publish an uncommitted photo or alt-text edit.
      delete body.profile_image_url;
      delete body.profile_image_alt;

      const result = await fetchJsonSafe('/api/admin/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!result.ok) {
        setError(result.data?.message ?? result.error ?? 'Could not save the profile.');
        return;
      }

      const payload = result.data as { message?: string };
      setNotice(payload.message ?? 'Profile saved successfully.');
    } catch {
      setError('Network error while saving the profile.');
    } finally {
      setSaving(false);
    }
  };

  const savePhoto = async () => {
    setPhotoSaving(true);
    setPhotoNotice('');
    setPhotoError('');
    try {
      const result = pendingPhoto
        ? await (() => {
            const formData = new FormData();
            formData.append('image', pendingPhoto);
            formData.append('alt', form.profile_image_alt ?? '');
            return fetchJsonSafe('/api/admin/profile', { method: 'POST', body: formData });
          })()
        : await fetchJsonSafe('/api/admin/profile', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              profile_image_url: form.profile_image_url,
              profile_image_alt: form.profile_image_alt ?? '',
            }),
          });
      if (!result.ok) {
        setPhotoError(result.data?.message ?? result.error ?? 'Could not save the homepage photo.');
        return;
      }
      const payload = result.data as { message?: string; data?: Partial<ProfileForm>; url?: string };
      setForm((prev) => ({
        ...prev,
        profile_image_url: payload.data?.profile_image_url ?? payload.url ?? prev.profile_image_url,
        profile_image_alt: payload.data?.profile_image_alt ?? prev.profile_image_alt ?? '',
      }));
      setPendingPhoto(null);
      setPhotoNotice('Homepage photo and alternative text saved successfully.');
    } catch {
      setPhotoError('Network error while saving the homepage photo.');
    } finally {
      setPhotoSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-2xl border border-border/80 bg-card py-16 text-sm text-muted-foreground">
        <Loader2 size={16} className="animate-spin" />
        Loading profile…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-bold tracking-tight">Profile settings</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          These details appear across the public site — the header, hero, about page and contact form.
        </p>
      </header>

      {notice && (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/8 px-4 py-2.5 text-sm text-emerald-600 dark:text-emerald-400">
          {notice}
        </p>
      )}
      {error && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/8 px-4 py-2.5 text-sm text-destructive">
          {error}
        </p>
      )}

      <section className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
        <h2 className="font-display text-lg font-semibold tracking-tight">Identity</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="brand_name">Brand name</Label>
            <Input
              id="brand_name"
              value={form.brand_name}
              onChange={(event) => set('brand_name', event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="full_name">Full name</Label>
            <Input
              id="full_name"
              value={form.full_name}
              onChange={(event) => set('full_name', event.target.value)}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="headline">Headline</Label>
            <Input
              id="headline"
              value={form.headline}
              onChange={(event) => set('headline', event.target.value)}
            />
            <p className="text-xs text-muted-foreground">The large statement in the hero section.</p>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="supporting_statement">Supporting statement</Label>
            <Textarea
              id="supporting_statement"
              rows={2}
              value={form.supporting_statement}
              onChange={(event) => set('supporting_statement', event.target.value)}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="short_bio">Short bio</Label>
            <Textarea
              id="short_bio"
              rows={2}
              value={form.short_bio}
              onChange={(event) => set('short_bio', event.target.value)}
            />
            <p className="text-xs text-muted-foreground">Used in the footer and on the home page.</p>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="full_bio">Full bio</Label>
            <Textarea
              id="full_bio"
              rows={7}
              value={form.full_bio}
              onChange={(event) => set('full_bio', event.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Separate paragraphs with a blank line. Shown on the about page.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
        <h2 className="font-display text-lg font-semibold tracking-tight" id="hero">Hero & landing copy</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="hero_eyebrow">Eyebrow caption</Label>
            <Input id="hero_eyebrow" value={form.hero_eyebrow} onChange={(event) => set('hero_eyebrow', event.target.value)} placeholder="Builder · Engineer · Founder" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hero_primary_cta_label">Primary button label</Label>
            <Input id="hero_primary_cta_label" value={form.hero_primary_cta_label} onChange={(event) => set('hero_primary_cta_label', event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hero_primary_cta_url">Primary button link</Label>
            <Input id="hero_primary_cta_url" value={form.hero_primary_cta_url} onChange={(event) => set('hero_primary_cta_url', event.target.value)} placeholder="/projects" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hero_secondary_cta_label">Secondary button label</Label>
            <Input id="hero_secondary_cta_label" value={form.hero_secondary_cta_label} onChange={(event) => set('hero_secondary_cta_label', event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="hero_secondary_cta_url">Secondary button link</Label>
            <Input id="hero_secondary_cta_url" value={form.hero_secondary_cta_url} onChange={(event) => set('hero_secondary_cta_url', event.target.value)} placeholder="/contact" />
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm" id="landing-page-photo">
        <h2 className="font-display text-lg font-semibold tracking-tight">Landing-page photo</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose an existing Media Library photo or stage a new file. Nothing is published to the homepage until you press Save photo & alternative text.
        </p>
        <div className="mt-5 grid gap-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:items-start">
          <div className="space-y-2">
            <Label htmlFor="homepage_photo">Homepage photo</Label>
            {photoPreview || form.profile_image_url ? (
              <img
                src={photoPreview ?? form.profile_image_url ?? ''}
                alt={form.profile_image_alt ?? 'Homepage photo preview'}
                className="mb-3 h-48 w-auto max-w-full rounded-lg border border-border object-cover"
              />
            ) : null}
            <ImagePicker
              value={pendingPhoto ? '' : form.profile_image_url ?? ''}
              onChange={(url) => {
                setPendingPhoto(null);
                set('profile_image_url', url || null);
                setPhotoNotice('');
                setPhotoError('');
              }}
              label="Choose from Media Library"
              allowUpload={false}
            />
            <div className="space-y-2">
              <Label htmlFor="homepage_photo_upload">Or choose a new photo from your device</Label>
              <Input
                id="homepage_photo_upload"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                onChange={(event) => {
                  const file = event.target.files?.[0] ?? null;
                  event.target.value = '';
                  if (!file) return;
                  if (!file.type.startsWith('image/')) {
                    setPhotoError('Choose a valid image file.');
                    return;
                  }
                  if (file.size > 2 * 1024 * 1024) {
                    setPhotoError('Choose an image that is 2 MB or smaller.');
                    return;
                  }
                  setPhotoError('');
                  setPhotoNotice('');
                  setPendingPhoto(file);
                }}
              />
              {pendingPhoto && <p className="text-xs text-muted-foreground">Selected: {pendingPhoto.name}. This file will not upload until you press Save photo & alternative text.</p>}
            </div>
            <p className="text-xs text-muted-foreground">
              Select an existing Media Library image, or choose a new local file. New local files stay on this form until you press the save button below.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="profile_image_alt">Alternative text</Label>
            <Input
              id="profile_image_alt"
              value={form.profile_image_alt ?? ''}
              onChange={(event) => {
                set('profile_image_alt', event.target.value);
                setNotice('');
              }}
              placeholder="Describe the photo for visitors using screen readers"
            />
            <p className="text-xs text-muted-foreground">
              This text is saved together with the photo when you press Save photo & alternative text.
            </p>
          </div>
        </div>
        {photoNotice && <p className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/8 px-4 py-2.5 text-sm text-emerald-600 dark:text-emerald-400">{photoNotice}</p>}
        {photoError && <p className="mt-4 rounded-lg border border-destructive/30 bg-destructive/8 px-4 py-2.5 text-sm text-destructive">{photoError}</p>}
        <div className="mt-5 flex justify-end">
          <Button type="button" onClick={savePhoto} disabled={photoSaving}>
            {photoSaving ? <><Loader2 size={16} className="animate-spin" /> Saving photo...</> : <><Save size={16} /> Save photo & alternative text</>}
          </Button>
        </div>
      </section>

      <section className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
        <h2 className="font-display text-lg font-semibold tracking-tight">Contact</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="email">Public email</Label>
            <Input id="email" type="email" value={PUBLIC_CONTACT_EMAIL} readOnly aria-readonly="true" />
            <p className="text-xs text-muted-foreground">Your public contact email is fixed to this address.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone_number">Phone number</Label>
            <Input id="phone_number" value={form.phone_number} onChange={(event) => set('phone_number', event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="whatsapp_number">WhatsApp number</Label>
            <Input id="whatsapp_number" value={form.whatsapp_number} onChange={(event) => set('whatsapp_number', event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="location">Location</Label>
            <Input id="location" value={form.location} onChange={(event) => set('location', event.target.value)} />
          </div>
        </div>
      </section>



      <section className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
        <h2 className="font-display text-lg font-semibold tracking-tight">Floating buttons</h2>
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          <div className="space-y-4">
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" className="h-4 w-4 rounded border-input accent-primary" checked={form.call_button_visible} onChange={(event) => set('call_button_visible', event.target.checked)} />
              Show the call button
            </label>
            <div className="space-y-2">
              <Label htmlFor="call_button_label">Call button label</Label>
              <Input id="call_button_label" value={form.call_button_label} onChange={(event) => set('call_button_label', event.target.value)} />
            </div>
          </div>
          <div className="space-y-4">
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" className="h-4 w-4 rounded border-input accent-primary" checked={form.whatsapp_button_visible} onChange={(event) => set('whatsapp_button_visible', event.target.checked)} />
              Show the WhatsApp button
            </label>
            <div className="space-y-2">
              <Label htmlFor="whatsapp_button_label">WhatsApp button label</Label>
              <Input id="whatsapp_button_label" value={form.whatsapp_button_label} onChange={(event) => set('whatsapp_button_label', event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="whatsapp_preset_message">Preset WhatsApp message</Label>
              <Textarea id="whatsapp_preset_message" rows={2} value={form.whatsapp_preset_message} onChange={(event) => set('whatsapp_preset_message', event.target.value)} />
            </div>
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving}>
          {saving ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <Save size={16} />
              Save changes
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
