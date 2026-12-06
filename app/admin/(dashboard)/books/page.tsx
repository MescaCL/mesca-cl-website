'use client';

import { AdminResource } from '@/components/admin/admin-resource';
import { StatusBadge } from '@/components/shared/status-badge';

const STATUS_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'published', label: 'Published' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'archived', label: 'Archived' },
];

export default function AdminBooksPage() {
  return (
    <AdminResource
      endpoint="/api/admin/books"
      itemLabel="Books"
      emptyMessage="No books yet. Add a book, longer work or manuscript when you're ready."
      defaultValues={{ status: 'draft', featured: false }}
      fields={[
        { name: 'title', label: 'Book title', type: 'text', required: true },
        { name: 'slug', label: 'URL slug', type: 'text', required: true, help: 'Lowercase letters, numbers and hyphens.' },
        { name: 'excerpt', label: 'Description / blurb', type: 'textarea' },
        { name: 'content', label: 'Book preview / content', type: 'richtext', help: 'Add a preview, sample chapter, images and supported embeds.' },
        { name: 'category', label: 'Category', type: 'text' },
        { name: 'tags', label: 'Tags', type: 'text', help: 'Comma separated.' },
        { name: 'status', label: 'Publication status', type: 'select', options: STATUS_OPTIONS },
        { name: 'published_at', label: 'Publication date', type: 'date' },
        { name: 'reading_time', label: 'Reading time (minutes)', type: 'number' },
        { name: 'cover_image_url', label: 'Book cover', type: 'image', help: 'Choose or upload the cover through the media library.' },
        { name: 'gallery_urls', label: 'Additional media', type: 'textarea', help: 'Optional JSON array of image/video URLs.' },
        { name: 'seo_title', label: 'SEO title', type: 'text' },
        { name: 'seo_description', label: 'SEO description', type: 'textarea' },
        { name: 'featured', label: 'Featured', type: 'checkbox' },
      ]}
      columns={[
        { key: 'title', label: 'Book' },
        { key: 'category', label: 'Category' },
        { key: 'status', label: 'Status', render: (item) => <StatusBadge status={String(item.status)} /> },
        { key: 'published_at', label: 'Published', render: (item) => item.published_at ? new Date(String(item.published_at)).toLocaleDateString('en-GB') : '—' },
      ]}
    />
  );
}
