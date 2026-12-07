import Link from 'next/link';
import { MapPin, Mail, Phone } from 'lucide-react';
import { SocialIcon } from '@/components/shared/social-icon';
import { NewsletterForm } from '@/components/newsletter/newsletter-form';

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
  ] = await Promise.all([
    getFooterExploreLinks(),
    getSetting('footer_newsletter_heading'),
    getSetting('footer_newsletter_description'),
    getSetting('footer_explore_heading'),
    getSetting('footer_contact_heading'),
    getSetting('footer_copyright_suffix'),
  ]);
  const contactEmail = PUBLIC_CONTACT_EMAIL;

  return (
    <footer className="border-t border-border/70 bg-muted/30">
      <div className="container py-14 md:py-16">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary font-display text-sm¶»§q«^