import type { Metadata } from 'next';
import { Mail, MapPin, Phone } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { SocialIcon } from '@/components/shared/social-icon';
import { getProfile, getSocialLinks, getSetting, getPageMetadata } from '@/lib/data';
import { PUBLIC_CONTACT_EMAIL } from '@/lib/site-config';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const meta = await getPageMetadata('about');
  return { title: meta.title, description: meta.description };
}

export default async function AboutPage() {
  const [profile, meta] = await Promise.all([getProfile(), getPageMetadata('about')]);
  const [
    socialLinks,
    storyHeading,
    detailsHeading,
    socialHeading,
  ] = await Promise.all([
    getSocialLinks(true),
    getSetting('about_story_heading'),
    getSetting('about_details_heading'),
    getSetting('about_social_heading'),
  ]);
  const contactEmail = PUBLIC_CONTACT_EMAIL;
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
          <div className="lg:col-span¶»§q«^