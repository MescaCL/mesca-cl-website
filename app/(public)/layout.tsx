import { getProfile, getSocialLinks, getNavItems, getHomepageMetadata, getSetting } from '@/lib/data';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { FloatingContact } from '@/components/layout/floating-contact';
import { PageViewTracker } from '@/components/analytics/page-view-tracker';

export const dynamic = 'force-dynamic';

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [profile, socialLinks, homepageMetadata, contactCtaLabel] = await Promise.all([getProfile(), getSocialLinks(true), getHomepageMetadata(), getSetting('header_contact_button_label')]);
  const navItems = (await getNavItems()).filter((item) => item.is_visible).map((item) => ({
    href: item.url ?? item.label.toLowerCase().replace(/\s+/g, '-'),
    label: item.label,
  }));

  return (
    <div className="relative flex min-h-screen flex-col">
      <PageViewTracker />
      <SiteHeader profile={profile} socialLinks={socialLinks} navItems={navItems} tagline={homepageMetadata.eyebrow} contactCtaLabel={contactCtaLabel ?? ''} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SiteFooter profile={profile} socialLinks={socialLinks} />
      <FloatingContact profile={profile} />
    </div>
  );
}
