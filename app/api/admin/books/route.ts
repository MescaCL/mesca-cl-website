import { z } from 'zod';
import { createCrudRoutes } from '@/lib/crud-routes';
import { getPosts, createPost, updatePost, deletePost } from '@/lib/data/content';

export const dynamic = 'force-dynamic';

const bookPayloadSchema = z.object({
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
});

const routes = createCrudRoutes({
  list: () => getPosts({ postType: 'book' }),
  create: (data) => createPost({ ...data, post_type: 'book' } as never),
  update: (id, data) => updatePost(id, { ...data, post_type: 'book' } as never),
  remove: (id) => deletePost(id),
  schema: bookPayloadSchema,
  resourceType: 'book',
  transform: (data) => {
    const payload: Record<string, unknown> = { ...data, post_type: 'book' };
    if ('featured' in payload) payload.featured = payload.featured ? 1 : 0;
    return payload;
  },
});

export const GET = routes.GET;
export const POST = routes.POST;
export const PUT = routes.PUT;
export const DELETE = routes.DELETE;
