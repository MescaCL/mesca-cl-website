import Link from 'next/link';
import { MapPin, Mail, Phone } from 'lucide-react';
import { SocialIcon } from '@/components/shared/social-icon';
import { NewsletterForm } from '@/components/newsletter/newsletter-form';
import { isEmailDeliveryConfigured } from '@/lib/email';

import { getFooterExploreLinks, getSetting } from '@/lib/data';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';
import type { Profile, SocialLink } from '@/types';

interface SiteFooterProps {
  profile: Profile | null;
  socialLinks: SocialLink[];
}

export async function SiteFooter({ profile, socialLinks }: SiteFooterProps) {
  const year = new Date().getFullYear();
  const brand = profile?.brand_name ?? '';
  const [
    exploreLinks,
    newsletterHeading,
    newsletterDescription,
    exploreHeading,
    contactHeading,
    copyrightSuffix,
    savedContactEmail,
  ] = await Promise.all([
    getFooterExploreLinks(),
    getSetting('footer_newsletter_heading'),
    getSetting('footer_newsletter_description'),
    getSetting('footer_explore_heading'),
    getSetting('footer_contact_heading'),
    getSetting('footer_copyright_suffix'),
    getSetting('public_contact_email'),
  ]);
  const contactEmail = savedContactEmail?.trim() || PUBLIC_CONTACT_EMAIL;

  return (
    <footer className="border-t border-border/70 bg-muted/30">
      <div className="container py-14 md:py-16">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary font-display text-sm font-bold text-primary-foreground">
                {brand.split(/\s+/).filter(Boolean).map((word) => word[0]).join('').slice(0, 2).toUpperCase()}
              </span>
              <span className="font-display text-lg font-semibold tracking-tight">{brand}</span>
            </Link>
            {profile?.short_bio && (
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
                {profile.short_bio}
              </p>
            )}

            {socialLinks.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-2">
                {socialLinks.map((link) => (
                  <a
                    key={link.id}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="grid h-10 w-10 place-items-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-foreground"
                    aria-label={link.label || link.platform}
                    title={link.label || link.platform}
                  >
                    <SocialIcon platform={link.icon || link.platform} className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div className="md:col-span-3">
            {exploreHeading && (
              <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-foreground">
                {exploreHeading}
              </h2>
            )}
            <ul className="mt-4 space-y-2.5 text-sm">
              {exploreLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
              {!exploreLinks.some((item) => item.href === '/support') && (
                <li>
                  <Link href="/support" className="text-muted-foreground transition-colors hover:text-foreground">
                    Support
                  </Link>
                </li>
              )}
            </ul>
          </div>

          <div className="md:col-span-4">
            {contactHeading && (
              <h2 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-foreground">
                {contactHeading}
              </h2>
            )}
            <ul className="mt-4 space-y-3 text-sm">
              {contactEmail && (
                <li>
                  <a
                    href={`mailto:${contactEmail}`}
                    className="group flex items-center gap-2.5 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <Mail size={15} className="text-muted-foreground/70 group-hover:text-primary" />
                    {contactEmail}
                  </a>
                </li>
              )}
              {profile?.phone_number && (
                <li>
                  <a
                    href={`tel:${profile.phone_number.replace(/\s+/g, '')}`}
                    className="group flex items-center gap-2.5 text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <Phone size={15} className="text-muted-foreground/70 group-hover:text-primary" />
                    {profile.phone_number}
                  </a>
                </li>
              )}
              {profile?.location && (
                <li className="flex items-center gap-2.5 text-muted-foreground">
                  <MapPin size={15} className="text-muted-foreground/70" />
                  {profile.location}
                </li>
              )}
            </ul>
          </div>
        </div>



        {(newsletterHeading || newsletterDescription) && (
          <section className="mt-12 grid gap-5 border-t border-border/70 pt-10 md:grid-cols-[0.9fr_1.1fr] md:items-center">
            <div>
              {newsletterHeading && <h2 className="font-display text-lg font-semibold tracking-tight">{newsletterHeading}</h2>}
              {newsletterDescription && <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">{newsletterDescription}</p>}
            </div>
            <div>
              {isEmailDeliveryConfigured() ? (
                <NewsletterForm source="site-footer" />
              ) : (
                <p className="text-sm leading-relaxed text-muted-foreground" role="status">
                  Newsletter sign-ups will open soon. Please check back later.
                </p>
              )}
            </div>
          </section>
        )}

        <div className="mt-12 flex flex-col gap-3 border-t border-border/70 pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          {brand && (
            <p>
              © {year} {brand}{copyrightSuffix ? `. ${copyrightSuffix}` : ''}
            </p>
          )}
          {profile?.location && (
            <p className="font-mono text-[11px] tracking-wide">
              {profile.location}
            </p>
          )}
        </div>
      </div>
    </footer>
  );
}