'use client';

import { AdminResource } from '@/components/admin/admin-resource';

export default function AdminNowItemsPage() {
  return (
    <AdminResource
      endpoint="/api/admin/now-items"
      itemLabel="Now Building"
      emptyMessage="Nothing in the current focus list yet. Add what you're working on."
      defaultValues={{ status: 'In progress', is_visible: true, sort_order: 0 }}
      fields={[
        { name: 'title', label: 'Title', type: 'text', required: true },
        { name: 'description', label: 'Description', type: 'textarea' },
        { name: 'category', label: 'Category', type: 'text' },
        { name: 'status', label: 'Status', type: 'text' },
        { name: 'next_milestone', label: 'Next milestone', type: 'text' },
        { name: 'link_url', label: 'Related link', type: 'text', placeholder: 'https://' },
        { name: 'image_url', label: 'Image URL', type: 'text', placeholder: 'https://' },
        { name: 'related_project_id', label: 'Related project ID', type: 'text' },
        { name: 'sort_order', label: 'Sort order', type: 'number' },
        { name: 'is_visible', label: 'Visible on website', type: 'checkbox' },
      ]}
      columns={[
        { key: 'title', label: 'Title' },
        { key: 'category', label: 'Category' },
        { key: 'status', label: 'Status' },
        { key: 'is_visible', label: 'Visible', render: (item) => (item.is_visible === 1 ? 'Yes' : 'No') },
        { key: 'sort_order', label: 'Order' },
      ]}
    />
  );
}
