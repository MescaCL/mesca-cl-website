import { NextResponse } from 'next/server';
import { requireAdmin, requireCsrf } from '@/lib/api-guard';
import { getDatabase } from '@/lib/db/index';

const ALLOWED_KEYS = new Set([
  // General
  'site_name', 'site_description', 'public_url', 'contact_email', 'public_contact_email',
  // Metadata & SEO
  'seo_title', 'seo_description', 'opengraph_image',
  // Homepage
  'hero_eyebrow', 'hero_primary_cta_label', 'hero_primary_cta_url',
  'hero_secondary_cta_label', 'hero_secondary_cta_url', 'hero_secondary_email',
  'homepage_eyebrow', 'homepage_title', 'homepage_description',
  // Social
  'social_x_url', 'social_github_url', 'social_linkedin_url', 'social_email_url',
  // Media
  'default_cover_image', 'default_cover_alt',
  // Editable legal-page copy
  'privacy_policy_content', 'terms_of_service_content',
  // Editable public section labels and supporting copy
  'footer_newsletter_heading', 'footer_newsletter_description',
  'footer_explore_heading', 'footer_contact_heading', 'footer_copyright_suffix',
  'about_story_heading', 'about_details_heading', 'about_social_heading',
  'contact_form_heading', 'contact_form_description', 'contact_direct_heading',
  'contact_email_label', 'contact_phone_label', 'contact_whatsapp_label',
  'contact_location_label', 'contact_response_time_label',
  'cta_band_button_label', 'header_contact_button_label',
  'homepage_stats_projects_label', 'homepage_stats_posts_label',
  'homepage_stats_milestones_label', 'homepage_stats_years_label',
  // Public empty-state and content labels managed from CMS Content Settings
  'projects_filter_label', 'projects_empty_heading', 'projects_empty_description',
  'blog_empty_heading', 'blog_empty_description', 'blog_read_article_label',
  'books_empty_heading', 'books_empty_description', 'books_explore_book_label',
  'journey_empty_heading', 'journey_empty_description', 'journey_chapter_heading', 'journey_chapter_description',
  'support_empty_heading', 'support_empty_description',
]);

function normalize(value: unknown): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  return null;
}

export const dynamic = 'force-dynamic';

function validateKey(key: string): string | null {
  return ALLOWED_KEYS.has(key) ? key : null;
}

const ALLOWED_CATEGORIES = new Set(['general', 'seo', 'homepage', 'social', 'media']);

function jsonError(message: string, status = 500) {
  return NextResponse.json({ message }, { status });
}

export async function GET() {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const db = getDatabase();
  try {
    const stmt = db.prepare(
      'SELECT id, key, value, category FROM site_settings ORDER BY category ASC, key ASC'
    );
    const rows = await stmt.all();
    const data = (rows as { id: string; key: string; value: string | null; category: string }[]).map((r) => ({
      id: r.id,
      key: r.key,
      value: r.value,
      category: r.category,
    }));
    return NextResponse.json({ data });
  } catch (error) {
    console.error('[admin:settings] load failed', error);
    return jsonError('Could not load settings.');
  } finally {
    db.close();
  }
}

export async function POST(request: Request) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid request body.', 400);
  }

  const record = body as { key?: unknown; value?: unknown; category?: unknown };
  const key = validateKey(typeof record.key === 'string' ? record.key : '');
  if (!key) return jsonError('Invalid setting key.', 422);

  const value = normalize(record.value);
  const cat = typeof record.category === 'string' ? record.category : 'general';
  if (!ALLOWED_CATEGORIES.has(cat)) return jsonError('Invalid category.', 422);

  const db = getDatabase();
  try {
    await db.prepare(
      `INSERT INTO site_settings (key, value, category) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, category = excluded.category, updated_at = CURRENT_TIMESTAMP`
    ).run(key, value, cat);
    return NextResponse.json({ message: 'Setting saved.', key, value, category: cat });
  } catch (error) {
    console.error('[admin:settings] save failed', error);
    return jsonError('Could not save setting.');
  } finally {
    db.close();
  }
}