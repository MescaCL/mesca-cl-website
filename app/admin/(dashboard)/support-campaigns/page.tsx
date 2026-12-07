'use client';

import { AdminResource } from '@/components/admin/admin-resource';
import { StatusBadge } from '@/components/shared/status-badge';
import { SupportManagement } from '@/components/admin/support-management';

export default function AdminSupportCampaignsPage() {
  return (
    <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 p-4">
      <div>
        <h2 className="font-semibold">Public Support page</h2>
        <p className="text-sm text-muted-foreground">Only campaigns marked for publishing appear on the public page.</p>
      </div>
      <a href="/support" target="_blank" rel="noreferrer" className="text-sm font-semibold text-primary underline underline-offset-4">View public page</a>
    </div>
    <AdminResource
      endpoint="/api/admin/support-campaigns"
      itemLabel="Support Campaigns"
      emptyMessage="No support campaigns yet. Create one when you're ready to accept support."
      defaultValues={{ currency: 'NGN', is_enabled: false, sort_order: 0 }}
      fields={[
        { name: 'title', label: 'Campaign title', type: 'text', required: true },
        { name: 'slug', label: 'URL slug', type: 'text', required: true, help: 'Lowercase letters, numbers and hyphens.' },
        { name: 'purpose', label: 'Short purpose', type: 'text' },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'cover_image_url', label: 'Cover image', type: 'image' },
        { name: 'suggested_amounts', label: 'Suggested amounts', type: 'text', help: 'Comma-separated values, e.g. 1000, 5000, 10000.' },
        { name: 'currency', label: 'Campaign base currency', type: 'select', required: true, options: [{ value: 'NGN', label: 'NGN — Nigerian Naira' }, { value: 'USD', label: 'USD — US Dollar' }, { value: 'GBP', label: 'GBP — British Pound' }, { value: 'EUR', label: 'EUR — Euro' }], help: 'Used as the campaign reporting currency. Supporters can still choose any enabled payment currency.' },
        { name: 'is_enabled', label: 'Publish campaign', type: 'checkbox', checkboxLabel: 'Show this campaign on the public Support page', help: 'If unchecked, the campaign remains a draft and visitors will not see it.' },
        { name: 'sort_order', label: 'Display order', type: 'number' },
      ]}
      columns={[
        { key: 'title', label: 'Campaign' },
        { key: 'currency', label: 'Currency' },
        {
          key: 'is_enabled',
          label: 'Status',
          render: (item) => <StatusBadge status={Number(item.is_enabled) === 1 ? 'published' : 'draft'} />,
        },
        { key: 'sort_order', label: 'Order' },
      ]}
    />
    <SupportManagement />
    </div>
  );
}
