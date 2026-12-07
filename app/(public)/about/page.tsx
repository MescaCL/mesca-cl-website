import type { Metadata } from 'next';
import { Mail, MapPin, Phone } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { SocialIcon } from '@/components/shared/social-icon';
import { getProfile, getSocialLinks, getSetting, getPageMetadata } from '@/lib/data';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getPageMetadata('about');
  return { ...(meta.title.trim() ? { title: meta.title.trim() } : {}), ...(meta.description.trim() ? { description: meta.description.trim() } : {}) };
}

export default async function AboutPage() {
  const [profile, meta] = await Promise.all([getProfile(), getPageMetadata('about')]);
  const [
    socialLinks,
    storyHeading,
    detailsHeading,
    socialHeading,
    savedContactEmail,
  ] = await Promise.all([
    getSocialLinks(true),
    getSetting('about_story_heading'),
    getSetting('about_details_heading'),
    getSetting('about_social_heading'),
    getSetting('public_contact_email'),
  ]);
  const contactEmail = savedContactEmail?.trim() || PUBLIC_CONTACT_EMAIL;
  const hasDetails = Boolean(profile?.location || contactEmail || profile?.phone_number);

  const fullBio = (profile?.full_bio ?? profile?.short_bio ?? '').split('\n').filter(Boolean);


  return (
    <>
      <PageHeader
        eyebrow={meta.eyebrow}
        title={meta.title || ''}
        description={meta.description || ''}
      />

      <section className="container py-16 md:py-24">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            {fullBio.length > 0 && (
              <>
                {storyHeading && <h2 className="font-display text-2xl font-bold tracking-tight">{storyHeading}</h2>}
                <div className="mt-6 space-y-5 text-[15px] leading-[1.75] text-muted-foreground">
                  {fullBio.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
                </div>
              </>
            )}
          </div>

          <aside className="lg:col-span-5">
            <div className="sticky top-24 space-y-5">
              {hasDetails && (
                <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
                  {detailsHeading && (
                    <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">
                      {detailsHeading}
                    </h2>
                  )}
                  <ul className="mt-5 space-y-4 text-sm">
                  {profile?.location && (
                    <li className="flex items-start gap-3">
                      <MapPin size={15} className="mt-0.5 shrink-0 text-primary" />
                      <span className="text-muted-foreground">{profile.location}</span>
                    </li>
                  )}
                  {contactEmail && (
                    <li className="flex items-start gap-3">
                      <Mail size={15} className="mt-0.5 shrink-0 text-primary" />
                      <a
                        href={`mailto:${contactEmail}`}
                        className="text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {contactEmail}
                      </a>
                    </li>
                  )}
                  {profile?.phone_number && (
                    <li className="flex items-start gap-3">
                      <Phone size={15} className="mt-0.5 shrink-0 text-primary" />
                      <a
                        href={`tel:${profile.phone_number.replace(/\s+/g, '')}`}
                        className="text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {profile.phone_number}
                      </a>
                    </li>
                  )}
                  </ul>
                </div>
              )}

              {socialLinks.length > 0 && (
                <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm">
                  {socialHeading && (
                    <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em]">
                      {socialHeading}
                    </h2>
                  )}
                  <div className="mt-5 flex flex-wrap gap-2">
                    {socialLinks.map((link) => (
                      <a
                        key={link.id}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground"
                      >
                        <SocialIcon platform={link.icon || link.platform} className="h-3.5 w-3.5" />
                        {link.label || link.platform}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}
