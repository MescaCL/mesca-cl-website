'use client';

import { AdminResource } from '@/components/admin/admin-resource';
import { StatusBadge } from '@/components/shared/status-badge';

export default function AdminSupportCampaignsPage() {
  return (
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
        { name: 'target_amount', label: 'Target amount', type: 'number' },
        { name: 'currency', label: 'Currency', type: 'text', required: true },
        { name: 'is_enabled', label: 'Publish campaign', type: 'checkbox' },
        { name: 'sort_order', label: 'Display order', type: 'number' },
        { name: 'bank_account_holder', label: 'Account holder', type: 'text' },
        { name: 'bank_name', label: 'Bank name', type: 'text' },
        { name: 'account_number', label: 'Account number', type: 'text' },
        { name: 'payment_instructions', label: 'Payment instructions', type: 'textarea' },
        { name: 'provider', label: 'Payment provider (optional)', type: 'text' },
      ]}
      columns={[
        { key: 'title', label: 'Campaign' },
        { key: 'currency', label: 'Currency' },
        { key: 'target_amount', label: 'Target' },
        {
          key: 'is_enabled',
          label: 'Status',
          render: (item) => <StatusBadge status={Number(item.is_enabled) === 1 ? 'published' : 'draft'} />,
        },
        { key: 'sort_order', label: 'Order' },
      ]}
    />
  );
}
