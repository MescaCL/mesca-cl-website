import { z } from 'zod';
import { createCrudRoutes } from '@/lib/crud-routes';
import { getPosts, createPost, updatePost, deletePost } from '@/lib/data/content';

export const dynamic = 'force-dynamic';

const bookBaseSchema = z.object({
  title: z.string().min(1, 'Title is required').max(200),
  slug: z.string().min(1, 'Slug is required').regex(/^[a-z0-9-]+$/, 'Slug must be lowercase letters, numbers and hyphens'),
  excerpt: z.string().max(500).optional().or(z.literal('')),
  content: z.string().optional().or(z.literal('')),
  status: z.enum(['draft', 'published', 'scheduled', 'archived']),
  category: z.string().optional().or(z.literal('')),
  tags: z.string().optional().or(z.literal('')),
  published_at: z.string().optional().or(z.literal('')),
  scheduled_at: z.string().optional().or(z.literal('')),
  reading_time: z.number().int().positive().optional(),
  featured: z.boolean().optional(),
  cover_image_url: z.string().url('Must be a valid URL').optional().or(z.literal('')),
  gallery_urls: z.string().optional().or(z.literal('')),
  seo_title: z.string().optional().or(z.literal('')),
  seo_description: z.string().optional().or(z.literal('')),
  book_access_mode: z.enum(['free', 'paid', 'preview']).optional(),
  soft_copy_enabled: z.boolean().optional(),
  soft_copy_pdf_url: z.string().max(240).optional().or(z.literal('')),
  soft_copy_price_ngn: z.number().nonnegative().optional(),
  soft_copy_preview_pages: z.number().int().min(0).max(100).optional(),
  hard_copy_enabled: z.boolean().optional(),
  hard_copy_price_ngn: z.number().nonnegative().optional(),
  book_rights_confirmed: z.boolean().optional(),
  soft_copy_gate_heading: z.string().max(160).optional().or(z.literal('')),
  soft_copy_gate_message: z.string().max(2000).optional().or(z.literal('')),
  soft_copy_gate_button: z.string().max(80).optional().or(z.literal('')),
});

const validateBookRules = (data: {
  soft_copy_enabled?: boolean;
  book_access_mode?: 'free' | 'paid' | 'preview';
  book_rights_confirmed?: boolean;
  soft_copy_pdf_url?: string;
  soft_copy_price_ngn?: number;
  soft_copy_preview_pages?: number;
}, ctx: z.RefinementCtx) => {
  if (data.soft_copy_enabled && data.book_access_mode !== 'free' && !data.book_rights_confirmed) {
    ctx.addIssue({ code: 'custom', path: ['book_rights_confirmed'], message: 'Confirm that you own or have permission to distribute this book before enabling paid access.' });
  }
  if (data.soft_copy_enabled && !data.soft_copy_pdf_url) {
    ctx.addIssue({ code: 'custom', path: ['soft_copy_pdf_url'], message: 'Upload the complete PDF to private storage before enabling the digital copy.' });
  }
  if (data.soft_copy_enabled && data.book_access_mode !== 'free' && !(Number(data.soft_copy_price_ngn) > 0)) {
    ctx.addIssue({ code: 'custom', path: ['soft_copy_price_ngn'], message: 'Enter a digital book price greater than zero.' });
  }
  if (data.soft_copy_enabled && data.book_access_mode !== 'free' && (!Number.isInteger(data.soft_copy_preview_pages) || Number(data.soft_copy_preview_pages) < 1)) {
    ctx.addIssue({ code: 'custom', path: ['soft_copy_preview_pages'], message: 'Set at least one free preview page (maximum 100) before enabling paid digital access.' });
  }
};

const bookPayloadSchema = bookBaseSchema.superRefine(validateBookRules);
const bookUpdateSchema = bookBaseSchema.partial().superRefine((data, ctx) => {
  // A partial update that only changes publication status should not fail
  // because the create schema has cross-field refinements. When digital-copy
  // settings are included, validate them together before saving.
  if (data.soft_copy_enabled === true) validateBookRules(data, ctx);
});

const routes = createCrudRoutes({
  list: () => getPosts({ postType: 'book' }),
  create: (data) => createPost({ ...data, post_type: 'book' } as never),
  update: (id, data) => updatePost(id, { ...data, post_type: 'book' } as never),
  remove: (id) => deletePost(id),
  schema: bookPayloadSchema,
  updateSchema: bookUpdateSchema,
  resourceType: 'book',
  transform: (data) => {
    const payload: Record<string, unknown> = { ...data, post_type: 'book' };
    if ('featured' in payload) payload.featured = payload.featured ? 1 : 0;
    for (const key of ['soft_copy_enabled', 'hard_copy_enabled', 'book_rights_confirmed']) {
      if (key in payload) payload[key] = payload[key] ? 1 : 0;
    }
    return payload;
  },
});

export const GET = routes.GET;
export const POST = routes.POST;
export const PUT = routes.PUT;
export const DELETE = routes.DELETE;
