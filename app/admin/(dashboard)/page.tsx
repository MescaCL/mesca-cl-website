import { Metadata } from 'next';
import Link from 'next/link';
import { LayoutDashboard, FolderKanban, FileText, Settings, ArrowRight, BookOpen, Milestone, Images, SlidersHorizontal, ListOrdered } from 'lucide-react';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Overview' };

const QUICK_LINKS = [
  { href: '/admin/settings', label: 'Profile & settings', desc: 'Upload your portrait, edit bio, social links', icon: Settings },
  { href: '/admin/projects', label: 'Projects', desc: 'Manage your project portfolio', icon: FolderKanban },
  { href: '/admin/posts', label: 'Posts & updates', desc: 'Articles, journal entries and gists', icon: FileText },
  { href: '/admin/books', label: 'Books', desc: 'Covers, previews and book pages', icon: BookOpen },
  { href: '/admin/milestones', label: 'Journey milestones', desc: 'Photos and public timeline entries', icon: Milestone },
  { href: '/admin/media', label: 'Media library', desc: 'Upload and reuse images and videos', icon: Images },
  { href: '/admin/cms-settings', label: 'CMS content & footer', desc: 'Edit page copy, labels and footer links', icon: SlidersHorizontal },
  { href: '/admin/nav-items', label: 'Navigation', desc: 'Control the public website menu', icon: ListOrdered },
];

export default async function AdminOverviewPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Welcome back</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your Mesca CL website content from here.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {QUICK_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="group rounded-xl border border-border/80 bg-card p-5 transition-colors hover:border-primary/40 hover:bg-accent/40"
          >
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <link.icon size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium">{link.label}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{link.desc}</p>
              </div>
              <ArrowRight size={16} className="text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </div>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-xl border border-border/80 bg-card p-5">
          <h2 className="font-display text-lg font-semibold">How publishing works</h2>
          <ol className="mt-3 space-y-3 text-sm text-muted-foreground">
            <li><strong className="text-foreground">1. Create or edit.</strong> Choose Posts, Books, Projects or Journey Milestones from the dashboard menu.</li>
            <li><strong className="text-foreground">2. Add your media.</strong> Use the image field to upload/select a cover or milestone photo. In the writing editor, choose Image to insert photos inside the story.</li>
            <li><strong className="text-foreground">3. Save and publish.</strong> Posts and books use Publication status. Projects use their publish setting. Milestones use Publish on public website.</li>
            <li><strong className="text-foreground">4. Check the public page.</strong> Published content is read from the same production database, so changes appear on the public site after saving—no separate copy-and-paste step.</li>
          </ol>
        </div>
        <div className="rounded-xl border border-border/80 bg-card p-5">
          <h2 className="font-display text-lg font-semibold">Where each public section is managed</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li><strong className="text-foreground">Homepage and profile:</strong> Edit Homepage / Profile Details / Profile &amp; Photograph.</li>
            <li><strong className="text-foreground">Journal:</strong> Posts &amp; Updates.</li>
            <li><strong className="text-foreground">Bookshelf:</strong> Books. Add a cover, preview text and optional gallery.</li>
            <li><strong className="text-foreground">Projects:</strong> Projects. Add a cover, description, gallery and public status.</li>
            <li><strong className="text-foreground">Journey:</strong> Journey Milestones. Add dates, photographs and formatted stories.</li>
            <li><strong className="text-foreground">Menu and page copy:</strong> Navigation and CMS Content &amp; Footer.</li>
            <li><strong className="text-foreground">Images and videos:</strong> Media Library. Files used by published content are protected from deletion.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
