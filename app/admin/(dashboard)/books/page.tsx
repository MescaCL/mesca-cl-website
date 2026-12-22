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
      defaultValues={{ status: 'draft', featured: false, book_access_mode: 'free', soft_copy_enabled: false, soft_copy_price_ngn: 0, soft_copy_preview_pages: 0, hard_copy_enabled: false, hard_copy_price_ngn: 0, book_rights_confirmed: false, soft_copy_gate_heading: 'You’ve only seen the beginning.', soft_copy_gate_message: 'The ideas that make this book worth keeping are still ahead. Unlock the complete edition to discover every remaining chapter, the deeper lessons and practical insights—and return to the full book whenever you need it.', soft_copy_gate_button: 'UNLOCK THE COMPLETE BOOK' }}
      fields={[
        { name: 'title', label: 'Book title', type: 'text', required: true },
        { name: 'slug', label: 'URL slug', type: 'text', required: true, help: 'Lowercase letters, numbers and hyphens.' },
        { name: 'excerpt', label: 'Description / blurb', type: 'textarea' },
        { name: 'content', label: 'Public free preview only', type: 'richtext', help: 'Everything entered here is visible to the public. Add only the free sample/preview. Upload the complete paid PDF separately in the private PDF field; never paste the full paid book here.' },
        { name: 'category', label: 'Category', type: 'text' },
        { name: 'tags', label: 'Tags', type: 'text', help: 'Comma separated.' },
        { name: 'status', label: 'Publication status', type: 'select', options: STATUS_OPTIONS },
        { name: 'published_at', label: 'Publication date', type: 'date' },
        { name: 'reading_time', label: 'Reading time (minutes)', type: 'number' },
        { name: 'cover_image_url', label: 'Book cover', type: 'image', help: 'Choose or upload the cover through the media library.' },
        { name: 'gallery_urls', label: 'Additional media', type: 'textarea', help: 'Optional JSON array of image/video URLs.' },
        { name: 'book_access_mode', label: 'Digital access model', type: 'select', options: [{ value: 'free', label: 'Free download' }, { value: 'paid', label: 'Paid full copy' }, { value: 'preview', label: 'Preview then paid full copy' }] },
        { name: 'soft_copy_enabled', label: 'Offer digital copy', type: 'checkbox' },
        { name: 'soft_copy_price_ngn', label: 'Digital copy price (NGN)', type: 'number', help: 'Enter the source price in naira. Currency conversion is handled at checkout.' },
        { name: 'soft_copy_pdf_url', label: 'Full digital book PDF (private)', type: 'privatePdf', help: 'Upload the original PDF to private storage. Never upload paid books through the public media library.' },
        { name: 'soft_copy_preview_pages', label: 'Last free preview page', type: 'number', help: 'Readers can read through this page. The complete-edition offer appears as a dark promotional overlay at the bottom of this same final preview page.' },
        { name: 'soft_copy_gate_heading', label: 'Locked-page headline', type: 'text', help: 'Example: You’ve only seen the beginning.' },
        { name: 'soft_copy_gate_message', label: 'Locked-page message', type: 'textarea', help: 'Build curiosity about what comes next without promising outcomes the book cannot guarantee. Highlight the deeper ideas, practical lessons and value of keeping the complete digital edition.' },
        { name: 'soft_copy_gate_button', label: 'Unlock button text', type: 'text', help: 'Example: UNLOCK THE COMPLETE BOOK' },
        { name: 'hard_copy_enabled', label: 'Accept hard-copy requests', type: 'checkbox' },
        { name: 'hard_copy_price_ngn', label: 'Hard-copy base price (NGN)', type: 'number', help: 'Delivery charges can be calculated separately based on destination.' },
        { name: 'book_rights_confirmed', label: 'I own or have distribution permission for this book', type: 'checkbox', help: 'Required before enabling paid or downloadable copies.' },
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
