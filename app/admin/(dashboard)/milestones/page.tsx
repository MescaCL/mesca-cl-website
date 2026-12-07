'use client';

import { AdminResource } from '@/components/admin/admin-resource';

export default function AdminMilestonesPage() {
  return (
    <AdminResource
      endpoint="/api/admin/milestones"
      itemLabel="Milestones"
      emptyMessage="No milestones yet. Add the first one to start your timeline."
      defaultValues={{ sort_order: 0, is_visible: false }}
      fields={[
        { name: 'title', label: 'Title', type: 'text', required: true },
        { name: 'description', label: 'Description', type: 'richtext', help: 'Format the milestone story and insert photographs or supported embeds.' },
        { name: 'milestone_date', label: 'Date', type: 'text', placeholder: 'e.g. 2024-06' },
        { name: 'category', label: 'Category', type: 'text' },
        { name: 'image_url', label: 'Milestone photograph', type: 'image', help: 'Upload a new image or choose one from your media library.' },
        { name: 'link_url', label: 'Link URL', type: 'text', placeholder: 'https://' },
        { name: 'sort_order', label: 'Sort order', type: 'number' },
        { name: 'is_visible', label: 'Publish on public website', type: 'checkbox', help: 'Leave off while drafting. Only visible milestones appear publicly.' },
      ]}
      columns={[
        { key: 'title', label: 'Title' },
        { key: 'milestone_date', label: 'Date' },
        { key: 'category', label: 'Category' },
        { key: 'sort_order', label: 'Order' },
        { key: 'is_visible', label: 'Public', render: (item) => (item.is_visible === 1 ? 'Published' : 'Draft') },
      ]}
    />
  );
}
