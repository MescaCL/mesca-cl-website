import { z } from 'zod';
import { createCrudRoutes } from '@/lib/crud-routes';
import {
  createSupportCampaign,
  deleteSupportCampaign,
  getSupportCampaigns,
  updateSupportCampaign,
  type SupportCampaignForm,
} from '@/lib/data/content';

export const dynamic = 'force-dynamic';

const supportCampaignSchema = z.object({
  title: z.string().min(1, 'Title is required').max(160),
  slug: z.string().min(1, 'Slug is required').max(180).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens.'),
  purpose: z.string().max(200).nullable().optional(),
  description: z.string().max(5000).nullable().optional(),
  cover_image_url: z.string().max(2000).nullable().optional(),
  suggested_amounts: z.string().max(500).nullable().optional(),
  target_amount: z.preprocess(
    (value) => value === '' ? null : value,
    z.number().nonnegative().nullable()
  ).optional(),
  currency: z.string().min(3).max(8).optional(),
  is_enabled: z.boolean().optional(),
  sort_order: z.preprocess(
    (value) => value === '' ? 0 : value,
    z.number().int()
  ).optional(),
  bank_account_holder: z.string().max(160).nullable().optional(),
  bank_name: z.string().max(160).nullable().optional(),
  account_number: z.string().max(64).nullable().optional(),
  payment_instructions: z.string().max(1000).nullable().optional(),
  provider: z.string().max(80).nullable().optional(),
});

function withoutProviderConfig<T extends { provider_config?: string | null }>(item: T) {
  const { provider_config: _privateConfig, ...safeItem } = item;
  return safeItem;
}

const routes = createCrudRoutes({
  list: async () => (await getSupportCampaigns(false)).map(withoutProviderConfig),
  create: async (data) => withoutProviderConfig(await createSupportCampaign(data as unknown as SupportCampaignForm)),
  update: async (id, data) => {
    const updated = await updateSupportCampaign(id, data as Partial<SupportCampaignForm>);
    return updated ? withoutProviderConfig(updated) : null;
  },
  remove: (id) => deleteSupportCampaign(id),
  schema: supportCampaignSchema,
  resourceType: 'support campaign',
  transform: (data) => {
    const payload: Record<string, unknown> = { ...data };
    if ('is_enabled' in payload) payload.is_enabled = payload.is_enabled ? 1 : 0;
    if ('target_amount' in payload && payload.target_amount === '') payload.target_amount = null;
    for (const key of ['purpose', 'description', 'cover_image_url', 'suggested_amounts', 'bank_account_holder', 'bank_name', 'account_number', 'payment_instructions', 'provider']) {
      if (key in payload && payload[key] === '') payload[key] = null;
    }
    return payload;
  },
});

export const GET = routes.GET;
export const POST = routes.POST;
export const PUT = routes.PUT;
export const DELETE = routes.DELETE;
