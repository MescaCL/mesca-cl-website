import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin, requireCsrf } from '@/lib/api-guard';
import {
  getCtaBandConfig,
  setCtaBandConfig,
  getFooterExploreLinks,
  setFooterExploreLinks,
  getPageMetadata,
  setPageMetadata,
  getContactResponseTime,
  setContactResponseTime,
  getHomepageSectionCopy,
  setHomepageSectionCopy,
} from '@/lib/data';

export const dynamic = 'force-dynamic';

const homepageSectionKeySchema = z.enum(['featured_work', 'now_building', 'journey_preview', 'latest_writing']);
const pageMetadataKeySchema = z.enum(['about', 'support', 'blog', 'projects', 'contact', 'journey', 'books']);

const ctaBandSchema = z.object({
  heading: z.string().min(1, 'Heading is required').max(200),
  description: z.string().min(1, 'Description is required').max(500),
});

const footerLinksSchema = z.object({
  links: z.array(
    z.object({
      href: z.string().min(1, 'URL is required').max(200),
      label: z.string().min(1, 'Label is required').max(80),
    })
  ),
});

// Metadata fields are intentionally allowed to be blank. Some pages (such as
// About) use the profile record for their visible heading and leave metadata
// title/description empty; rejecting those empty defaults made every save fail.
const pageMetadataSchema = z.object({
  eyebrow: z.string().max(100).optional(),
  title: z.string().max(200).optional(),
  description: z.string().max(500).optional(),
});

const contactResponseTimeSchema = z.object({
  time: z.string().min(1, 'Response time is required').max(200),
});

export async function GET(request: NextRequest) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const { searchParams } = new URL(request.url);
  const section = searchParams.get('section');
  const page = searchParams.get('page');

  try {
    if (section === 'cta-band') {
      const config = await getCtaBandConfig();
      return NextResponse.json({ data: config });
    }

    if (section === 'footer-links') {
      const links = await getFooterExploreLinks();
      return NextResponse.json({ data: { links } });
    }

    if (section === 'page-metadata' && page) {
      const pageKey = pageMetadataKeySchema.safeParse(page);
      if (!pageKey.success) return NextResponse.json({ message: 'Invalid page.' }, { status: 400 });
      const metadata = await getPageMetadata(pageKey.data);
      return NextResponse.json({ data: metadata });
    }

    if (section === 'homepage-section-copy') {
      const copy = await getHomepageSectionCopy();
      return NextResponse.json({ data: copy });
    }

    if (section === 'contact-response-time') {
      const time = await getContactResponseTime();
      return NextResponse.json({ data: { time } });
    }

    return NextResponse.json({ message: 'Invalid section.' }, { status: 400 });
  } catch (error) {
    console.error('[cms-content] GET failed', error);
    return NextResponse.json({ message: 'Could not load CMS content.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const csrfError = requireCsrf(request);
  if (csrfError) return csrfError;
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;

  const body = await request.json();
  const { section, ...payload } = body;

  try {
    if (section === 'cta-band') {
      const parsed = ctaBandSchema.safeParse(payload);
      if (!parsed.success) {
        return NextResponse.json({ message: 'Invalid CTA band data.' }, { status: 422 });
      }
      await setCtaBandConfig(parsed.data);
      return NextResponse.json({ message: 'CTA band updated.' });
    }

    if (section === 'footer-links') {
      const parsed = footerLinksSchema.safeParse(payload);
      if (!parsed.success) {
        return NextResponse.json({ message: 'Invalid footer links data.' }, { status: 422 });
      }
      await setFooterExploreLinks(parsed.data.links);
      return NextResponse.json({ message: 'Footer links updated.' });
    }

    if (section === 'page-metadata' && payload.page) {
      const pageKey = pageMetadataKeySchema.safeParse(payload.page);
      const parsed = pageMetadataSchema.safeParse(payload);
      if (!pageKey.success || !parsed.success) {
        return NextResponse.json({ message: 'Invalid page metadata.' }, { status: 422 });
      }
      await setPageMetadata(
        pageKey.data,
        { eyebrow: parsed.data.eyebrow, title: parsed.data.title, description: parsed.data.description }
      );
      return NextResponse.json({ message: 'Page metadata updated.' });
    }

    if (section === 'homepage-section-copy' && payload.key) {
      const key = homepageSectionKeySchema.safeParse(payload.key);
      const parsed = pageMetadataSchema.safeParse(payload);
      if (!key.success || !parsed.success) {
        return NextResponse.json({ message: 'Invalid homepage section content.' }, { status: 422 });
      }
      await setHomepageSectionCopy(key.data, parsed.data);
      return NextResponse.json({ message: 'Homepage section content updated.' });
    }

    if (section === 'contact-response-time') {
      const parsed = contactResponseTimeSchema.safeParse(payload);
      if (!parsed.success) {
        return NextResponse.json({ message: 'Invalid response time.' }, { status: 422 });
      }
      await setContactResponseTime(parsed.data.time);
      return NextResponse.json({ message: 'Contact response time updated.' });
    }

    return NextResponse.json({ message: 'Invalid section.' }, { status: 400 });
  } catch (error) {
    console.error('[cms-content] POST failed', error);
    return NextResponse.json(
      {
        message: 'Could not update CMS content.',
        detail: error instanceof Error ? error.message : 'Unknown database error.',
      },
      { status: 500 }
    );
  }
}