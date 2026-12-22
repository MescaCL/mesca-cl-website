'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

import {
  LayoutDashboard,
  Home,
  User,
  Image,
  FolderKanban,
  FileText,
  BookOpen,
  ShoppingBag,
  Inbox,
  Settings,
  Shield,
  LogOut,
  Menu,
  X,
  ExternalLink,
  ListOrdered,
  Milestone,
  Radio,
  Images,
  Share2,
  Tags,
  BarChart3,
  MessageSquare,
  Mail,
  SlidersHorizontal,
  HeartHandshake,
} from 'lucide-react';

import { classNames } from '@/components/ui/utils';

const NAV = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/settings#hero', label: 'Edit Homepage', icon: Home },
  { href: '/admin/settings#profile-details', label: 'Profile Details', icon: User },
  { href: '/admin/settings#profile-image', label: 'Profile & Photograph', icon: Image },
  { href: '/admin/projects', label: 'Projects', icon: FolderKanban },
  { href: '/admin/posts', label: 'Posts & Updates', icon: FileText },
  { href: '/admin/books', label: 'Books', icon: BookOpen },
  { href: '/admin/book-orders', label: 'Book Orders', icon: ShoppingBag },
  { href: '/admin/milestones', label: 'Journey Milestones', icon: Milestone },
  { href: '/admin/now', label: 'Now Building', icon: Radio },
  { href: '/admin/support-campaigns', label: 'Support Campaigns', icon: HeartHandshake },
  { href: '/admin/social-links', label: 'Social Links', icon: Share2 },
  { href: '/admin/categories', label: 'Categories', icon: Tags },
  { href: '/admin/media', label: 'Media Library', icon: Images },
  { href: '/admin/nav-items', label: 'Navigation', icon: ListOrdered },
  { href: '/admin/cms-settings', label: 'CMS Content & Footer', icon: SlidersHorizontal },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin/comments', label: 'Comments', icon: MessageSquare },
  { href: '/admin/newsletter', label: 'Newsletter', icon: Mail },
  { href: '/admin/messages', label: 'Contact Messages', icon: Inbox },
  { href: '/admin/settings', label: 'Site Settings', icon: Settings },
  { href: '/admin/account', label: 'Account Security', icon: Shield },
];


export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [hash, setHash] = useState('');
  const [alerts, setAlerts] = useState({ messages: 0, orders: 0 });

  useEffect(() => {
    let active = true;
    const refreshAlerts = async () => {
      try {
        const response = await fetch('/api/admin/notifications', { cache: 'no-store' });
        if (!response.ok) return;
        const data = await response.json();
        if (active) setAlerts({ messages: Number(data.messages) || 0, orders: Number(data.orders) || 0 });
      } catch { /* Keep the last known counts if the network is temporarily unavailable. */ }
    };
    void refreshAlerts();
    const timer = window.setInterval(refreshAlerts, 30000);
    const update = () => setHash(window.location.hash);
    update();
    window.addEventListener('hashchange', update);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('hashchange', update); };
  }, []);

  const isActive = (href: string, exact?: boolean) => {
    const [path, targetHash] = href.split('#');
    if (targetHash) {
      return pathname === path && hash === `#${targetHash}`;
    }
    if (path === '/admin/settings') {
      return pathname === path && hash === '';
    }
    if (exact) return pathname === path;
    return pathname.startsWith(path);
  };


  const handleSignOut = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  };

  const navContent = (
    <>
      <div className="flex h-16 items-center gap-2.5 border-b border-border/70 px-5">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary font-display text-sm font-bold text-primary-foreground">
          MC
        </span>
        <div className="flex flex-col leading-none">
          <span className="font-display text-sm font-semibold">Admin</span>
          <span className="mt-0.5 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
            Mesca CL
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="ml-auto grid h-9 w-9 place-items-center rounded-md border border-border text-muted-foreground lg:hidden"
          aria-label="Close menu"
        >
          <X size={16} />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Admin navigation">
        {NAV.map((item) => {
          const [navPath, navHash] = item.href.split('#');
          const isHashOnly = Boolean(navHash);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={(e) => {
                setOpen(false);
                if (isHashOnly) {
                  // Hash-only navigation (same pathname): set hash directly so
                  // hashchange fires and the settings page updates its section.
                  e.preventDefault();
                  window.location.hash = navHash;
                }
              }}
              className={classNames(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                isActive(item.href, item.exact)
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <item.icon size={16} />
              <span className="min-w-0 flex-1">{item.label}</span>
              {item.href === '/admin/messages' && alerts.messages > 0 && <span aria-label={`${alerts.messages} unread messages`} className="inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm">{alerts.messages > 99 ? '99+' : alerts.messages}</span>}
              {item.href === '/admin/book-orders' && alerts.orders > 0 && <span aria-label={`${alerts.orders} new book orders`} className="inline-flex min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm">{alerts.orders > 99 ? '99+' : alerts.orders}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-border/70 p-3">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="mb-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ExternalLink size={16} />
          View website
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
        >
          <LogOut size={16} />
          Sign out
        </button>
      </div>
    </>
  );

  return (
    <div className="flex min-h-screen bg-muted/20">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-border/70 bg-card lg:flex">
        {navContent}
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative flex h-full w-72 flex-col border-r border-border/70 bg-card">
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/70 bg-background/90 px-4 backdrop-blur-xl sm:px-6 lg:hidden">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="grid h-9 w-9 place-items-center rounded-md border border-border text-foreground"
            aria-label="Open menu"
          >
            <Menu size={16} />
          </button>
          <span className="font-display text-sm font-semibold">Admin</span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
